# Gastos — Arquitectura Técnica

## 1. Stack Tecnológico

- **Framework:** Next.js (App Router + TypeScript) — unifica frontend PWA, Server Components, Server Actions/Route Handlers y el endpoint del webhook de Apple Pay en un único deploy.
- **Estilos:** Tailwind CSS v4 consumiendo directamente `Diseño definitivo/tokens.css`.
- **Animaciones y UI Nativa iOS:**
  - `motion` (Framer Motion) para transiciones 60–120Hz con físicas de resorte (`springs`) y `layoutId`.
  - `vaul` para bottom sheets deslizables estilo iOS en móvil.
  - `lucide-react` para iconografía monoline limpia.
- **Gráficas:** `recharts` + SVG animado con `motion` para la torta/donut interactiva con expansión táctil al pulsar porciones.
- **Exportación Excel:** `xlsx` (SheetJS) ejecutado en cliente o Route Handler para generar archivos `.xlsx` reales de cualquier mes.
- **Base de Datos y Auth:** Supabase (PostgreSQL 17 + Supabase Auth + Row Level Security) con `@supabase/supabase-js` y `@supabase/ssr`.
- **Hosting y CI/CD:** Vercel (Hobby Plan) conectado automáticamente al repositorio de GitHub.

---

## 2. Infraestructura y Seguridad del Repositorio

- **GitHub:** `https://github.com/yanezmateo/Gastos` (rama principal `main`).
  - **Aviso importante de seguridad:** actualmente el repositorio está configurado como **público**. Todo secreto (`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` / publishable key, `CRON_SECRET`) **nunca** debe commitearse al repo; deben vivir exclusivamente en `.env.local` (ignorado en `.gitignore`) y en las **Environment Variables de Vercel**. Se recomienda pasar el repo a privado en GitHub si no se desea exponer el código fuente.
- **Vercel:** Team `yanezmateo2005-7536s-projects` (`team_OsEgkFhcvFVwv7XqO8rTVsOA`). Deploy automático en cada `git push` a `main`.
  - **Keep-alive de Supabase:** incluye un Vercel Cron semanal liviano (`GET /api/cron/keep-alive` protegido con `CRON_SECRET`) para hacer un `SELECT 1` mínimo en Supabase y evitar que el proyecto gratuito pase a `INACTIVE` tras 7 días sin tráfico.
- **Supabase:** Organización `yanezmateo` (`grmbnrkgmydlufvwwfca`), proyecto nuevo dedicado en región **`sa-east-1`** (São Paulo, mínima latencia para Uruguay). No reutilizar ni modificar el proyecto existente `LaBelgrano` (`INACTIVE`).

---

## 3. Diseño de Base de Datos (PostgreSQL + Supabase Best Practices)

### 3.1 Convenciones Aplicadas
- Claves primarias `uuid` con `gen_random_uuid()`.
- Montos financieros **siempre en `numeric(12, 2)`** (jamás `float` / `real`).
- Fechas/horas en `timestamptz` (UTC almacenado, interpretado en zona horaria `America/Montevideo` UTC-3 al derivar el mes contable).
- Claves de mes normalizadas como `date` siempre al día 1 del mes (`YYYY-MM-01`, ej. `2026-12-01`) para consultas e índices ultra-rápidos sin funciones `date_trunc` en `WHERE`.
- **RLS obligatorio en todas las tablas de `public`:**
  - Usar siempre `TO authenticated` (nunca `auth.role()`, que está deprecado).
  - Envolver `auth.uid()` en subquery `(select auth.uid()) = user_id` para cachear por consulta (100x más rápido).
  - En políticas `FOR UPDATE`, incluir siempre **ambos** `USING` y `WITH CHECK`.
  - Indexar todas las columnas `user_id` usadas en políticas RLS.

### 3.2 Esquema SQL Definitivo

```sql
-- 1. Perfiles de usuario (1:1 con auth.users)
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'America/Montevideo',
  salary_pay_day smallint not null default 1 check (salary_pay_day between 1 and 28),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Historial de sueldo mensual (no altera meses pasados)
create table public.salary_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'UYU' check (currency in ('UYU', 'USD')),
  effective_from date not null, -- siempre día 1 del mes, ej: 2026-12-01
  created_at timestamptz not null default now(),
  unique (user_id, currency, effective_from)
);

-- 3. Categorías editables por usuario
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  color text not null,
  icon text not null default 'tag',
  is_unnecessary boolean not null default false, -- marca especial para categoría "Innecesario"
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- 4. Reglas de gastos fijos y suscripciones recurrentes
create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency in ('UYU', 'USD')),
  category_id uuid references public.categories(id) on delete set null,
  day_of_month smallint not null default 1 check (day_of_month between 1 and 28),
  start_month date not null, -- primer día del mes de inicio (YYYY-MM-01)
  end_month date,            -- opcional si se pausa/finaliza en un mes futuro
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Movimientos / Gastos (manual, recurrente o Apple Pay)
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null, -- NULL = "Sin categorizar"
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency in ('UYU', 'USD')),
  merchant_raw text,
  merchant_clean text not null,
  normalized_merchant text, -- lowercase sin símbolos para matching en merchant_rules
  source text not null check (source in ('apple_pay', 'manual', 'recurring')),
  card_name text,
  notes text,
  occurred_at timestamptz not null default now(),
  month_key date not null, -- YYYY-MM-01 calculado en timezone del usuario
  idempotency_key text,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Reglas aprendidas por comercio (auto-categorización)
create table public.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  normalized_merchant text not null,
  display_name text,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_merchant)
);

-- 7. Tokens personales para el Atajo de Apple Pay (solo hash almacenado)
create table public.webhook_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'iPhone Principal',
  token_hash text not null unique, -- SHA-256 hex del bearer token
  token_prefix text not null,      -- primeros 8 chars visibles para identificar en UI
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
```

### 3.3 Índices Recomendados

```sql
create index salary_history_user_month_idx
  on public.salary_history (user_id, currency, effective_from desc);

create index categories_user_order_idx
  on public.categories (user_id, is_archived, sort_order);

create index recurring_rules_user_active_idx
  on public.recurring_rules (user_id, is_active, start_month);

create index expenses_user_month_occurred_idx
  on public.expenses (user_id, month_key desc, occurred_at desc);

create index expenses_user_uncategorized_idx
  on public.expenses (user_id, month_key)
  where category_id is null;

create unique index expenses_recurring_month_uidx
  on public.expenses (user_id, recurring_rule_id, month_key)
  where recurring_rule_id is not null;

create unique index expenses_idempotency_uidx
  on public.expenses (user_id, idempotency_key)
  where idempotency_key is not null;

create index merchant_rules_user_idx
  on public.merchant_rules (user_id, normalized_merchant);

create index webhook_tokens_user_idx
  on public.webhook_tokens (user_id)
  where revoked_at is null;
```

### 3.4 Políticas RLS Estándar (Patrón aplicado a todas las tablas con `user_id`)

```sql
alter table public.profiles enable row level security;
alter table public.salary_history enable row level security;
alter table public.categories enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.expenses enable row level security;
alter table public.merchant_rules enable row level security;
alter table public.webhook_tokens enable row level security;

-- Ejemplo aplicado a expenses (replicar para todas las tablas de usuario)
create policy "expenses_select_own" on public.expenses
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "expenses_insert_own" on public.expenses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "expenses_update_own" on public.expenses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "expenses_delete_own" on public.expenses
  for delete to authenticated
  using ((select auth.uid()) = user_id);
```

*(Nota: Para `webhook_tokens`, el usuario autenticado puede ver sus prefijos (`SELECT`), revocar (`UPDATE`) y crear nuevos vía Server Action/Route Handler que genera el token aleatorio, muestra el secreto **una sola vez** al usuario y guarda únicamente el `token_hash` SHA-256).*

---

## 4. Lógica de Sueldo y Materialización de Recurrentes (Sin Cron Frágil)

### 4.1 Sueldo efectivo de un mes `M`
Para consultar el sueldo de cualquier mes (`month_key = 'YYYY-MM-01'`):
```sql
select amount
from public.salary_history
where user_id = $1
  and currency = 'UYU'
  and effective_from <= $2
order by effective_from desc
limit 1;
```
De este modo, cambiar el sueldo en diciembre de 2026 crea un registro `effective_from = '2026-12-01'`, dejando noviembre, octubre y meses anteriores intactos.

### 4.2 Materialización idempotente de gastos fijos
En lugar de depender de un cron nocturno que puede fallar o duplicar registros si el usuario mira el mes antes o después, cada vez que se carga un mes `M` en la app (no futuro lejano, o mes actual + anteriores desde `start_month`), el servidor ejecuta `ensureMonthRecurringExpenses(userId, monthKey)`:
1. Busca reglas en `recurring_rules` donde `is_active = true`, `start_month <= monthKey` y `(end_month is null or end_month >= monthKey)`.
2. Inserta en `expenses` con `source = 'recurring'`, `recurring_rule_id = rule.id`, `month_key = monthKey` y `occurred_at` en el `day_of_month` correspondiente.
3. Usa `ON CONFLICT (user_id, recurring_rule_id, month_key) WHERE recurring_rule_id IS NOT NULL DO NOTHING`.
4. Si el usuario edita o borra una instancia ya generada en un mes puntual, queda esa edición del mes sin recrearse.

---

## 5. Contrato Blindado de Apple Pay (`POST /api/webhooks/apple-pay`)

### 5.1 Request esperado
- **Endpoint:** `POST /api/webhooks/apple-pay`
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: Bearer <token_personal>`
- **Body (flexible y tolerante a errores de formato de iOS):**
```json
{
  "amount": "450,50",
  "currency": "UYU",
  "merchant": "MERPAGO*KIOSCO CENTRAL",
  "card": "Itau Debito",
  "timestamp": "2026-12-17T18:30:00-03:00",
  "idempotency_key": "2026-12-17T18:30:00-03:00|450.50|MERPAGO*KIOSCO CENTRAL"
}
```

### 5.2 Reglas de Blindaje del Servidor
1. **Validación de token:** calcula `SHA-256` del Bearer token y busca en `webhook_tokens` (`revoked_at IS NULL`) usando el cliente server-side con `service_role`. Actualiza `last_used_at`.
2. **Parser defensivo de monto (`parseFlexibleAmount`):**
   - Limpia texto, espacios, símbolos (`$U`, `UYU`, `US$`, `USD`, `$`).
   - Detecta formato uruguayo (`"1.250,50"` → `1250.50`) y formato anglosajón (`"1,250.50"` o `"14.99"` → `14.99`).
   - Nunca falla por separadores de miles ni comas decimales.
3. **Detección de moneda (`parseCurrency`):**
   - Detecta `"USD"`, `"US$"`, `"U$S"`, `"DÓLAR"` → `'USD'`.
   - Cualquier otro caso o campo vacío → default `'UYU'`.
4. **Limpieza de comercio (`cleanMerchant`):**
   - Guarda `merchant_raw` intacto.
   - Limpia prefijos típicos de posnet (`MERPAGO*`, `MP*`, `POS `) para mostrar `merchant_clean` prolijo y calcula `normalized_merchant`.
5. **Anti-duplicados (doble capa):**
   - **Capa 1:** Si viene `idempotency_key` y ya existe para ese `user_id`, devuelve `200 OK` (`status: "duplicate_ignored"`) sin duplicar fila.
   - **Capa 2 (ventana de 90 segundos):** Si no trae `idempotency_key` o reenvió el atajo, verifica si en los últimos 90s ya existe un gasto con mismo `user_id`, `amount`, `currency` y `normalized_merchant`; si existe, ignora el duplicado y devuelve `200 OK`.
6. **Auto-categorización sin rechazos:**
   - Busca `normalized_merchant` en `merchant_rules` del usuario.
   - Si encuentra coincidencia: asigna `category_id` y `display_name` automáticamente.
   - Si no encuentra: guarda igual el gasto con `category_id = NULL` (`Sin categorizar`), registra `raw_payload` completo en `jsonb` para auditoría, y responde `201 Created`.

---

## 6. Arquitectura del Atajo de iOS (Instalación en 1 Minuto + Cola Offline)

Como Apple no permite compartir *Automatizaciones Personales* por link, pero sí permite compartir **Atajos normales por Link de iCloud**, se divide en dos partes mínimas:

### 6.1 El Atajo compartible **"Registrar Gasto"** (1 Link de iCloud)
- Configurado con **Import Question** al instalar: solicita pegar el **Token personal** copiado desde la app.
- Flujo interno del Atajo:
  1. Recibe la `Entrada del atajo` (objeto Transacción de Wallet).
  2. Extrae `Comercio`, `Monto`, `Moneda` y `Tarjeta`.
  3. **Workaround obligatorio de iOS:** pasa la variable `Monto` por una acción **`Texto`** antes de insertarla en el Diccionario JSON (evita el bug conocido de iOS donde el número crudo llega vacío en segundo plano).
  4. Arma el **Diccionario JSON** (`amount`, `currency`, `merchant`, `card`, `timestamp` actual en formato ISO).
  5. Ejecuta `Obtener contenido de URL` (`POST https://<dominio>/api/webhooks/apple-pay`, `Authorization: Bearer <token>`, timeout corto).
  6. **Blindaje Offline:** verifica si la respuesta falló o no hay conexión.
     - Si falló: guarda la línea JSON en un archivo local `pendientes.jsonl` en iCloud Drive (`Shortcuts/Gastos/pendientes.jsonl`).
     - Si tuvo éxito y existía `pendientes.jsonl`: lee y reenvía cada línea pendiente y borra el archivo al vaciar la cola.

### 6.2 La Automatización Personal en el iPhone (3 toques, 1 sola vez)
1. Abrir **Atajos → Automatización → `+` → Transacción**.
2. Marcar **Cualquier tarjeta**, **Ejecutar de inmediato**, **Notificar al ejecutar: Desactivado** → `Siguiente`.
3. Agregar **1 sola acción:** `Ejecutar atajo` → elegir **"Registrar Gasto"** y pasar **`Entrada del atajo`** como parámetro de entrada.

### 6.3 Limitaciones conocidas documentadas al usuario
- Funciona automático y silencioso en pagos presenciales **NFC con iPhone**.
- No dispara en compras web/in-app de Apple Pay ni es confiable si se paga solo con Apple Watch sin el iPhone activo cerca; para esos casos existen los **gastos recurrentes** (suscripciones) y la **carga rápida `+`** (2 toques).

---

## 7. Persistencia de Sesión en PWA iOS

Para que en iPhone 14+ instalada como app (`apple-mobile-web-app-capable`) pida Email + Contraseña solo la primera vez y luego abra instantáneo como una app nativa:
- Usar `@supabase/ssr` con cookies seguras (`httpOnly` donde corresponda, `sameSite: 'lax'`, `secure: true` en producción, `maxAge` extendido de refresco).
- Refresco transparente del token en `middleware.ts` (o `proxy.ts` en Next.js 15/16).
- Pantalla inicial optimizada con *App Shell* inmediato y **splash/esqueleto limpio** en `#f3f3f1` para cero parpadeos blancos al abrir desde el Home Screen.

---

## 8. Estructura de Carpetas Sugerida (Next.js App Router)

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx              # Shell responsive (TabBar iOS + Sidebar PC)
│   │   ├── page.tsx                # Inicio (Resumen UYU + USD + Bandeja rápida)
│   │   ├── movimientos/page.tsx    # Lista móvil / Planilla PC + Export .xlsx
│   │   ├── analisis/page.tsx       # Donut interactivo + Evolución + Hormiga
│   │   ├── ajustes/page.tsx        # Sueldo, Recurrentes, Categorías, Apple Pay
│   │   └── onboarding/page.tsx     # Calibración guiada primera vez
│   ├── api/
│   │   ├── webhooks/apple-pay/route.ts
│   │   ├── export/xlsx/route.ts
│   │   └── cron/keep-alive/route.ts
│   ├── manifest.ts                 # Web App Manifest PWA
│   └── globals.css                 # Importa Diseño definitivo/tokens.css
├── components/
│   ├── ui/                         # Primitivas (Button, Card, Sheet Vaul, Chip)
│   ├── charts/                     # InteractiveDonut, MonthlyComparison
│   ├── expenses/                   # QuickAddSheet, UncategorizedTray, TablePC
│   └── navigation/                 # IOSBottomBar, DesktopSidebar, MonthPicker
├── lib/
│   ├── supabase/                   # client.ts, server.ts, admin.ts, middleware.ts
│   ├── formatters.ts               # formatUYU, formatUSD, monthKey (America/Montevideo)
│   ├── apple-pay-parser.ts         # Parser defensivo + normalización de comercios
│   ├── recurring.ts                # ensureMonthRecurringExpenses + getEffectiveSalary
│   └── export-xlsx.ts              # Generador Excel de 2 hojas
└── supabase/
    └── migrations/                 # Migraciones SQL versionadas
```
