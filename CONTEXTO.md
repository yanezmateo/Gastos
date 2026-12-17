# CONTEXTO DEL PROYECTO — Gastos

> Documento maestro de contexto para retomar o continuar el desarrollo en cualquier sesión de IA sin perder decisiones de diseño, producto ni infraestructura.

## 1. Resumen del Proyecto
**Gastos** es una aplicación web diseñada con experiencia casi nativa de iOS (PWA instalable desde Safari en iPhone 14+ y vista responsive completa para PC) que registra automáticamente pagos presenciales con Apple Pay vía Atajos de iOS, gestiona sueldo mensual y gastos fijos recurrentes, muestra análisis visuales (gráfica de torta interactiva y foco en gastos hormiga) y exporta cualquier mes a Excel (`.xlsx`).

- **Usuario inicial:** la pareja del creador (para entender con claridad en qué se va el dinero mes a mes).
- **Escalabilidad:** multi-usuario desde el día 1 (Supabase Auth + Row Level Security por `user_id`) para sumar al creador o familiares más adelante sin reescribir la arquitectura.

---

## 2. Decisiones Cerradas
1. **Nombre confirmado:** **Gastos**.
2. **Monedas:** **UYU (`$U`)** y **USD (`US$`)** en **totales estrictamente separados** (sin conversión automática entre monedas).
3. **Sueldo automático con historial:** se configura en el onboarding (monto + día de cobro) y se aplica todos los meses; al modificarlo aplica desde ese mes hacia adelante (`effective_from`) sin alterar meses pasados.
4. **Onboarding de calibración:** en el primer ingreso pregunta sueldo, vivienda/alquiler, suscripciones no-NFC (Netflix, HBO/Max, Spotify, iCloud+, etc.), otros gastos fijos (psicóloga, medicamentos, celular, internet) y guía la instalación del Atajo de Apple Pay.
5. **9 Categorías iniciales (editables):** `Supermercado`, `Comida y salidas`, `Transporte`, `Hogar y servicios`, `Suscripciones`, `Salud`, `Compras personales`, **`Innecesario`** *(gastos hormiga recurrentes: chicles, alfajor, antojos)* y `Otros`. + Bandeja temporal `Sin categorizar` para comercios nuevos de Apple Pay con aprendizaje automático (`merchant_rules`).
6. **Login estilo app local:** Email + Contraseña con sesión persistente en cookies dentro de la PWA iOS (pide credenciales la primera vez en el dispositivo y luego entra directo).
7. **RWD (90% móvil / 10% PC):** "cajitas" modulares tipo App Store; en iPhone usa barra inferior flotante translúcida estilo iOS + bottom sheets (`vaul`); en PC usa sidebar discreto, grilla Bento y **planilla contable amplia** en `Movimientos` con exportación a `.xlsx`.
8. **Animaciones:** modernas y fluidas (`motion` a 60–120Hz), orientadas a iPhone 14 en adelante.
9. **Apple Pay blindado:** webhook idempotente (`POST /api/webhooks/apple-pay`) vía RPC SHA-256 + parser tolerante de montos/monedas + Atajo reutilizable compartible por link de iCloud.

---

## 3. Mapa de Documentación y Diseño

| Archivo | Contenido |
|---|---|
| [`Diseño definitivo/DESIGN.md`](Diseño%20definitivo/DESIGN.md) | Guía visual definitiva (fusión de `Era`, `IPhone Duo` y `Ventriloc`), reglas RWD, animaciones y componentes. |
| [`Diseño definitivo/tokens.css`](Diseño%20definitivo/tokens.css) | Variables CSS (`:root`) y `@theme` para Tailwind CSS v4. |
| [`Diseño definitivo/tokens.json`](Diseño%20definitivo/tokens.json) | Tokens estructurados en JSON (colores, tipografía, radios, springs). |
| [`Diseño definitivo/logos/`](Diseño%20definitivo/logos/) | Nuevas propuestas de billetera marrón cuero / alternativa (`billetera-1-cuero.png` a `billetera-4-alternativa.png`). |
| [`docs/PRODUCTO.md`](docs/PRODUCTO.md) | Reglas de negocio, onboarding de calibración, vistas y roadmap. |
| [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) | Stack, esquema SQL completo + RLS, contrato del webhook Apple Pay y estructura Next.js. |
| `Diseños/` | Referencias originales de Refo Styles (`Era`, `IPhone Duo`, `Ventriloc`). |

---

## 4. Infraestructura Conectada
- **GitHub:** `https://github.com/yanezmateo/Gastos` (rama `main`; actualmente público — cero secretos en Git).
- **Vercel:** Team `yanezmateo2005-7536s-projects` (`team_OsEgkFhcvFVwv7XqO8rTVsOA`), proyecto `gastos` conectado a `yanezmateo/Gastos` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Supabase:** Org `yanezmateo` (`grmbnrkgmydlufvwwfca`), proyecto nuevo **`Gastos`** (`mrovvqinsobrxvmqxepg`, región `sa-east-1`, `ACTIVE_HEALTHY`). Esquema SQL + RLS + trigger + RPC `ingest_apple_pay_expense` aplicados. *(Proyecto `LaBelgrano` intacto).*

---

## 5. Estado Actual y Próximos Pasos (Para continuar desde casa)
- **Implementado y pusheado en el MVP:**
  - Base de datos completa en Supabase con RLS, seed de 9 categorías, historial de sueldo, recurrentes y RPC `ingest_apple_pay_expense`.
  - App Next.js 15 + Tailwind CSS v4 + `motion` + `vaul` + `xlsx` + `@supabase/ssr`:
    - Login / Registro persistente para PWA iOS.
    - Stepper de Onboarding de calibración (5 pasos).
    - Shell responsive (Bottom Tab Bar flotante iOS + Sidebar PC + `QuickAddSheet`).
    - 4 vistas completas: `Inicio` (UYU + USD separados, bandeja rápida *Sin categorizar*, foco en *Innecesario*), `Movimientos` (lista móvil + planilla PC inline + exportar `.xlsx`), `Análisis` (torta SVG interactiva + evolución 6 meses + top comercios) y `Ajustes` (sueldo histórico, recurrentes, categorías, token y test en vivo de Apple Pay).
    - PWA Manifest + íconos temporales cargados con `billetera-1-cuero.png`.
- **Pendiente al retomar desde casa:**
  1. Elegir logo definitivo entre `billetera-1-cuero.png`, `billetera-2-tarjetero.png`, `billetera-3-espresso.png`, `billetera-4-alternativa.png` (o iterar).
  2. Probar registro + onboarding en el iPhone, instalar en pantalla de inicio desde Safari y configurar la Automatización de Apple Pay en Atajos.
  3. Ajustes finos visuales o de métricas según uso real.
