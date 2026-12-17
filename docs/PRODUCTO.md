# Gastos — Especificación de Producto

## 1. Propósito y Usuarios

**Gastos** es una aplicación web instalable como app nativa en iOS (PWA) y accesible desde PC, pensada inicialmente para ayudar a **la pareja del creador** a visualizar con claridad y sin fricción **en qué se le va el dinero mes a mes**.

- **Uso inmediato:** una persona (su pareja) usando iPhone 14+ con Apple Pay + navegador en PC cuando quiere revisar la planilla completa o exportar a Excel.
- **Preparada para crecer:** arquitectura multi-usuario desde el día 1 (`user_id` + aislamiento total por cuenta) para que en el futuro pueda usarla el creador o cualquier familiar con su propia sesión y sus propios datos.

---

## 2. Reglas de Negocio Fundamentales

### 2.1 Monedas: Pesos Uruguayos (UYU) y Dólares (USD)
- Se soportan **exclusivamente `UYU` (`$U`) y `USD` (`US$`)**.
- **Totales estrictamente separados:** nunca se aplica conversión automática de USD a UYU ni se mezclan en una misma suma.
  - Ejemplo: el sueldo y los gastos diarios suelen estar en `UYU`, mientras que suscripciones (Netflix, iCloud+, Spotify, compras online) pueden estar en `USD`.
  - La pantalla principal muestra el balance y gasto en `UYU` como bloque principal, y un bloque separado con el total mensual en `USD`.
  - Las gráficas y exportaciones muestran cada moneda por separado (toggle `UYU | USD` en gráficas y columnas/totales separados en `.xlsx`).

### 2.2 Sueldo Mensual Automático con Historial
- En el onboarding inicial se pregunta **cuánto cobra por mes (en UYU)** y **qué día suele cobrar** (por defecto día `1`).
- Cada mes la app toma automáticamente ese sueldo sin que haya que cargarlo de nuevo.
- **Cambio de sueldo sin romper el pasado:** si en un mes futuro el sueldo sube o cambia, el usuario lo actualiza desde ese mes en adelante (`effective_from = primer día del mes elegido`). Todos los meses anteriores conservan intacto el sueldo histórico que regía en ese momento.

### 2.3 Categorías Iniciales (9 editables + estado Sin categorizar)
Al registrarse un usuario, la app crea automáticamente estas 9 categorías editables (puede renombrarlas, cambiar color/ícono, ocultarlas o crear nuevas):

1. **Supermercado**
2. **Comida y salidas**
3. **Transporte**
4. **Hogar y servicios**
5. **Suscripciones**
6. **Salud**
7. **Compras personales**
8. **Innecesario** *(pensada específicamente para anotar y visibilizar **gastos hormiga** recurrentes: chicles, alfajor, café al paso, antojos — tiene un indicador propio en Inicio y Análisis)*
9. **Otros**

Además existe el estado transitorio **`Sin categorizar`** (`category_id = null`): cuando entra un gasto automático desde Apple Pay de un comercio nuevo, **nunca se descarta ni falla**; se guarda igual en esa bandeja para que se pueda categorizar en 1 toque. Apenas el usuario lo categoriza una vez, la app puede aprender la regla de ese comercio (`merchant_rules`) para que futuras compras allí se categoricen solas.

---

## 3. Onboarding de Calibración (Primera Vez)

Cuando un usuario entra por primera vez, un flujo guiado rápido y amigable calibra su economía mensual para no empezar "en cero":

1. **Paso 1 — Sueldo mensual:** *"¿Cuánto cobrás por mes?"* (monto en `$U` + día aproximado de cobro, default `1`).
2. **Paso 2 — Vivienda fija:** *"¿Pagás alquiler o gastos comunes?"* (sí/no; si sí, monto en `UYU` o `USD`, día del mes y nombre opcional).
3. **Paso 3 — Suscripciones (no pasan por NFC):** grilla de chips tocables con íconos listos (`Netflix`, `Max / HBO`, `Spotify`, `iCloud+`, `YouTube Premium`, `Disney+`, `Gimnasio`) + botón `Agregar otra`. Al tocar un chip pide solo el monto y moneda (`USD` o `UYU` preseleccionada según el servicio típico).
4. **Paso 4 — Otros gastos fijos no-NFC:** chips sugeridos (`Psicóloga / Terapia`, `Medicamentos`, `Plan celular`, `Internet / Antel`, `Boleto / STM`) + botón `Agregar otro gasto fijo` (con frecuencia mensual).
5. **Paso 5 — Conectar Apple Pay (salteable, 1 minuto):**
   - Botón para copiar su **Token personal** con 1 toque.
   - Link directo de iCloud para instalar el Atajo **"Registrar Gasto"**.
   - Guía visual de 3 pasos para crear la Automatización Personal en iOS (*Transacción → Ejecutar de inmediato → Ejecutar atajo*).
   - Botón **"Enviar gasto de prueba"** para confirmar en vivo que la conexión funciona.

*(Todos los gastos fijos configurados acá quedan guardados como reglas recurrentes editables en cualquier momento desde Ajustes).*

---

## 4. Canales de Registro de Gastos

1. **Apple Pay silencioso (Automático — iPhone 14+):**
   - Al pagar en un comercio físico con Apple Pay, iOS dispara el Atajo en segundo plano y envía el monto, comercio, moneda y tarjeta a la API.
   - Cero intervención del usuario en la caja; si no hay señal en el local, el Atajo lo guarda en una cola local en el iPhone y lo envía después.
2. **Gastos fijos y suscripciones recurrentes (Automático mensual):**
   - Se materializan automáticamente en cada mes (alquiler, HBO, Netflix, psicóloga, medicamentos, etc.).
   - Se pueden pausar, editar monto solo para un mes puntual o editar hacia adelante.
3. **Carga manual en 2 toques (Botón `+`):**
   - Para efectivo, transferencias, QR, pagos online o gastos hormiga (*Innecesario*).
   - Teclado numérico inmediato, moneda `UYU` / `USD`, chip de categoría, descripción opcional y guardar.

---

## 5. Vistas y Funcionalidades de la App

### 5.1 `Inicio` (Resumen del mes)
- Selector de mes (`< Diciembre 2026 >`).
- **Cajita principal UYU:** disponible del mes (`Sueldo - Gastado UYU`), barra de progreso del sueldo y resumen compacto.
- **Cajita USD:** total gastado del mes en `US$` (separado, sin conversión).
- **Bandeja rápida "Sin categorizar"** (solo visible si hay pagos recientes de Apple Pay pendientes de categoría; se resuelven en 1 toque directo desde ahí).
- **Indicador de "Innecesario" (gastos hormiga):** monto acumulado del mes y cantidad de compras hormiga para dar visibilidad real.
- **Últimos movimientos** del mes con acceso rápido a ver todos.

### 5.2 `Movimientos` (Planilla integrada + Exportación Excel)
- **En móvil:** lista cronológica agrupada por día con búsqueda y filtros rápidos (categoría, moneda, origen: Apple Pay / Recurrente / Manual, o "Sin categorizar"). Tocar una fila abre el sheet de edición o eliminación.
- **En PC (Desktop):** **planilla contable amplia** estilo Excel/Sheets limpio dentro de la misma app, con edición inline de categoría/monto/nota, ordenamiento y filtros combinados.
- **Botón "Exportar mes (.xlsx)":** genera y descarga en el acto un archivo Excel real del mes seleccionado con dos hojas:
  1. `Movimientos`: Fecha, Hora, Comercio/Descripción, Categoría, Origen, Moneda (`UYU`/`USD`), Monto, Notas.
  2. `Resumen`: Totales del mes separados en `UYU` y `USD`, Sueldo, Disponible en `UYU`, y desglose por categoría en cada moneda.

### 5.3 `Análisis` (Gráficas Interactivas)
- Toggle superior `UYU | USD` (gráficas independientes por moneda).
- **Gráfica de Torta / Donut interactiva:** distribución del gasto mensual por categoría. Al tocar una porción o categoría se destaca el detalle exacto (`$U` / `US$`, `% del total` y `% del sueldo` en UYU) y permite filtrar sus movimientos.
- **Evolución mensual:** comparativa de los últimos 6 meses (barras limpias para ver si el gasto total y la categoría *Innecesario* suben o bajan).
- **Top comercios y foco en gastos hormiga:** ranking de comercios donde más se gasta y resumen específico de *Innecesario*.

### 5.4 `Ajustes`
- **Sueldo mensual:** editar monto y mes de vigencia (`effective_from`).
- **Suscripciones y Gastos Fijos:** agregar, pausar, editar o eliminar reglas recurrentes.
- **Categorías:** crear nuevas, editar nombre/color/ícono o archivar.
- **Apple Pay e Integración iOS:** ver/regenerar token personal, instrucciones de instalación del Atajo por link de iCloud, historial de últimos webhooks recibidos y prueba de conexión.
- **Cuenta:** cambiar contraseña y cerrar sesión (en iOS PWA la sesión persiste tras el primer login para sentirse local).

---

## 6. Roadmap

### Fase 1 — MVP Completo (Construcción inmediata tras aprobar diseño y logo)
- Auth Email + Contraseña con sesión persistente estilo app local en iOS PWA.
- Onboarding de calibración (sueldo + alquiler + suscripciones + gastos fijos + setup Apple Pay).
- Dashboard `Inicio` con UYU/USD separados, bandeja rápida de categorización y foco en *Innecesario*.
- `Movimientos` responsive (lista iOS en móvil + planilla integrada en PC) + exportación `.xlsx` mensual.
- `Análisis` con torta interactiva y comparativa mensual.
- `Ajustes` (sueldo histórico, recurrentes, categorías, token y guía Apple Pay).
- Endpoint blindado `POST /api/webhooks/apple-pay` + aprendizaje de comercios + documentación/link del Atajo iOS con cola offline.

### Fase 2 — Evolución Futura (Opcional)
- Presupuestos o alertas suaves por categoría (ej. tope mensual para *Innecesario*).
- Espacios compartidos opcionales (si en el futuro vos y tu pareja quieren ver un fondo común además de lo personal).
- Notificaciones Push Web en iOS PWA al recibir un gasto automático para categorizarlo desde la pantalla bloqueada.
