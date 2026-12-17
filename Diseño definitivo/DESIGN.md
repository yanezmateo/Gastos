# Gastos — Sistema de Diseño Definitivo

> Libro financiero editorial sobre papel cálido, con la fluidez táctil e inmediatez de una app nativa de iOS.

**Tema:** Claro único (`light`) · **Dispositivo principal:** iPhone 14+ en modo PWA (`standalone`) · **Secundario:** Desktop / PC (`>= 768px` y `>= 1024px`) · **Monedas:** `$U` (UYU) y `US$` (USD) en totales separados.

---

## 1. Principios de Diseño (Síntesis de Referencias)

Este sistema toma lo mejor de las tres referencias guardadas en `Diseños/` y descarta lo que choca con una app financiera de uso diario en iPhone:

| Origen | Qué adoptamos | Qué descartamos |
|---|---|---|
| **Era** (`Diseños/Era/`) | Lienzo cálido `#f3f3f1` (Parchment), tarjetas blancas planas sin sombras, tinta `#191a17`, cifras grandes en peso liviano (`380`/`400`), `tabular-nums`, y los acentos calmos **Sage (`#add2d1`)** y **Dusk (`#c9c5e1 → #ead3dd`)**. | Hero de landing de 56px con 80px de separación; en app móvil el espacio vertical se optimiza para ver balance y movimientos al instante. |
| **IPhone Duo** (`Diseños/IPhone Duo/`) | Tipografía nativa `SF Pro Display` / `SF Pro Text` en iOS, radios generosos (`24px`–`28px`), superficies frosted glass (`backdrop-filter: blur(20px)`) para la barra inferior flotante y headers, uso puntual de `#0071e3` en acciones textuales estilo iOS, y respeto estricto de `safe-area-inset`. | Títulos marketing de 80px y carruseles horizontales de hardware. |
| **Ventriloc** (`Diseños/Ventriloc/`) | Protagonismo editorial de gráficas limpias sobre tarjetas blancas, tono cálido `Ivory (#ebe6dd)` para bloques fijos/onboarding y puntuación quirúrgica con **Ember Orange (`#ff682c`)** y **Brass (`#816729`)** en datos clave. | Botones cuadrados `0px` y esquinas asimétricas `6px 0px 0px` (en iOS móvil la geometría orgánica y consistente se siente mucho más nativa). |

---

## 2. Paleta de Colores y Reglas de Superficie

**Regla de oro:** El 90% de la interfaz es papel cálido (`#f3f3f1`), tarjetas blancas (`#ffffff`) y tinta carbón (`#191a17`). El color entra solo para comunicar estado financiero, categorías en gráficas o alertas reales.

### 2.1 Superficies e Ink
| Rol | Hex / Valor | Token | Uso obligatorio |
|---|---|---|---|
| Canvas principal | `#f3f3f1` | `--color-canvas` | Fondo de toda la app (nunca `#ffffff` puro como fondo general). |
| Tarjeta ("cajita") | `#ffffff` | `--color-surface` | Todas las tarjetas modulares de contenido y gráficas. Sin sombra pesada. |
| Superficie secundaria | `#f5f5f7` | `--color-surface-subtle` | Inputs, chips inactivos, filas secundarias, estado hover suave. |
| Glass iOS | `rgba(250, 250, 252, 0.78)` | `--color-surface-frosted` | Barra inferior flotante en móvil y header pegajoso con `blur(20px) saturate(180%)`. |
| Borde sutil | `#e6e6e4` | `--color-border` | Divisores `1px` entre filas de gastos, bordes de tarjetas planas. |
| Borde de control | `#d6d6d6` | `--color-border-strong` | Contorno de inputs enfocados/inactivos y botones outline. |
| Ink principal | `#191a17` | `--color-ink` | Títulos, montos, íconos activos, CTA pill primario (fondo Ink, texto blanco). |
| Ink secundario | `#4d4d4d` | `--color-ink-secondary` | Valores secundarios en planillas, notas, etiquetas de tabla. |
| Ink apagado | `#868784` | `--color-ink-muted` | Fechas, subtítulos, placeholders, íconos de tabs inactivos. |

### 2.2 Acentos Editoriales y Funcionales
| Nombre | Valor | Token | Dónde usar |
|---|---|---|---|
| **Sage** | `#add2d1` | `--color-sage` | Tarjeta/pill de sueldo ingresado, balance positivo saludable y progreso favorable. |
| **Sage Deep** | `#9dbebe` | `--color-sage-deep` | Borde o acento tonal sobre superficies Sage. |
| **Dusk Gradient** | `linear-gradient(135deg, #c9c5e1 0%, #ead3dd 100%)` | `--gradient-dusk` | Bloque separado de totales y suscripciones en **USD (`US$`)**. |
| **Ivory** | `#ebe6dd` | `--color-ivory` | Bloques de gastos fijos automáticos y tarjetas de calibración en el onboarding. |
| **Ember Orange** | `#ff682c` | `--color-ember` | **Uso quirúrgico:** categoría *Innecesario* (gastos hormiga), badge de *Sin categorizar* y alerta si el gasto supera el ritmo esperado. **Nunca** como relleno de botón CTA principal. |
| **Brass** | `#816729` | `--color-brass` | Trazos de comparación histórica, categoría *Hogar y servicios*. |
| **iOS Blue** | `#0071e3` | `--color-ios-blue` | Solo links de texto compacto estilo iOS (`Editar`, `Ver todos`, `Cambiar sueldo`). |

### 2.3 Paleta Armonizada de Categorías (9 iniciales + Sin categorizar)
1. **Supermercado:** `#5b8c85`
2. **Comida y salidas:** `#d98a5f`
3. **Transporte:** `#7a8ea3`
4. **Hogar y servicios:** `#816729`
5. **Suscripciones:** `#9a8ec2`
6. **Salud:** `#6fa89b`
7. **Compras personales:** `#c49ba6`
8. **Innecesario (gastos hormiga):** `#ff682c` *(destaque intencional para generar conciencia visual)*
9. **Otros:** `#868784`
10. **Sin categorizar (bandeja Apple Pay):** `#191a17` con punto/borde `#ff682c`

### 2.4 Cero Sombras Pesadas
Las tarjetas separan niveles por contraste de `#ffffff` sobre `#f3f3f1` y borde hairline `1px solid #e6e6e4`. La **única** elevación permitida con sombra suave (`--shadow-floating-bar`) es la **barra de navegación flotante inferior** y el **botón `+`** para desprenderse visualmente del scroll.

---

## 3. Tipografía y Formato de Monedas (Uruguay)

### 3.1 Familias
- **En iPhone / Safari / PWA:** usa nativamente `-apple-system, BlinkMacSystemFont, "SF Pro Display" / "SF Pro Text"` para sensación 100% nativa.
- **En Windows / Desktop / fallback:** `Inter` (vía `next/font/google` asignada a `--font-inter`) con pesos `400`, `500`, `600`.

### 3.2 Escala y Regla Tabular
- **Display Amount (Balance / Total del mes):** `40px` en móvil, `48px` en PC, peso `380`–`400`, `line-height: 1.05`, `letter-spacing: -0.025em`. **Nunca** usar bold `700` en cifras grandes; la ligereza editorial es parte de la identidad.
- **Heading (Título de pantalla):** `28px`, peso `400`–`500`, tracking `-0.02em`.
- **Subheading (Título de cajita/card):** `19px`, peso `500`, tracking `-0.015em`.
- **Body / Filas:** `16px` (evita zoom automático de iOS en inputs!), peso `400`–`500`.
- **Body-sm:** `14px`, peso `400`–`500`.
- **Caption / Labels:** `12px`, peso `500`, tracking `-0.01em`.
- **Regla obligatoria en todo número, fecha y monto:** aplicar siempre `.tabular-nums` (`font-variant-numeric: tabular-nums lining-nums; font-feature-settings: "tnum" 1, "lnum" 1;`) para que columnas de precios y contadores animados jamás "salten" horizontalmente.

### 3.3 Formato Estricto de Monedas (sin conversión automática)
- **Pesos Uruguayos (`UYU`):** símbolo `$U` + espacio fino + miles con `.` y decimales con `,` solo si no son `.00`.
  - Ejemplos: `$U 45.000`, `$U 1.250`, `$U 385,50`.
- **Dólares (`USD`):** símbolo `US$` + espacio fino + miles con `.` y siempre 2 decimales si hay centavos (o exactos).
  - Ejemplos: `US$ 14,99`, `US$ 120`.
- **Separación visual:** UYU y USD **nunca se suman ni se convierten entre sí**. La tarjeta principal muestra el balance y gasto en **UYU**, y debajo o al lado convive una cápsula/tarjeta **Dusk** con el total gastado en **USD** del mes.

---

## 4. Arquitectura Responsive (RWD: 90% iPhone 14+ / 10% PC)

### 4.1 Mobile (`< 768px` — iPhone 14 en adelante en PWA `standalone`)
- **Estructura en "cajitas" modulares (estilo App Store):** tarjetas apiladas verticalmente con `gap: 12px` y padding lateral de pantalla `16px`.
- **Header superior pegajoso (`ios-frosted`):**
  - Respeta `padding-top: calc(12px + var(--safe-top))`.
  - Muestra título de vista a la izquierda y **selector de mes tipo pill** (`< Dic 2026 >`) a la derecha.
- **Barra de navegación inferior flotante estilo iOS:**
  - Fija abajo, centrada, flotando sobre `calc(12px + var(--safe-bottom))`, ancho `calc(100% - 32px)`, altura `64px`, radio `9999px`, fondo `ios-frosted`, borde `1px` hairline y `--shadow-floating-bar`.
  - **5 ítems exactos:**
    1. `Inicio` (ícono casa)
    2. `Movimientos` (ícono lista/recibo)
    3. Botón central **`+`** (círculo Ink `#191a17`, ícono blanco, carga manual rápida en 2 toques)
    4. `Análisis` (ícono torta/gráfico)
    5. `Ajustes` (ícono sliders/perfil)
  - El tab activo usa una cápsula animada con `motion` (`layoutId="active-tab-pill"`).
- **Bottom Sheets nativos (`vaul`):** crear gasto, categorizar un gasto de Apple Pay, editar sueldo o editar una fila se abren en un *drawer* deslizable desde abajo (`radius-sheet: 28px`, manija superior gris de `36px x 5px`, fondo `#ffffff`).

### 4.2 Desktop / PC (`>= 768px` y `>= 1024px`)
- **Navegación:** desaparece la barra inferior flotante y aparece un **sidebar izquierdo limpio** (`248px` de ancho, fondo `#f3f3f1`, borde derecho `1px solid #e6e6e4`) con marca **Gastos**, selector de mes, los 4 destinos principales y un botón pill prominente `+ Nuevo gasto`.
- **Contenedor principal:** `max-width: 1200px`, padding `32px 40px`.
- **`Inicio` y `Análisis`:** grilla **Bento** modular de 12 columnas (las mismas "cajitas" se reacomodan lado a lado: Hero Balance UYU + Tarjeta USD + Torta interactiva + Últimos movimientos + Gastos hormiga).
- **`Movimientos` en PC (modo planilla integrada):** cuando la pareja entra desde la computadora para ver todo como un Excel ordenado sin salir de la app, esta vista renderiza una **tabla contable de ancho completo** sobre tarjeta blanca `24px`:
  - Columnas: `Fecha`, `Comercio / Descripción`, `Categoría` (pill clickeable para cambiar inline en 1 clic), `Origen` (Apple Pay / Recurrente / Manual), `Moneda` (`UYU` / `USD`), `Monto` (alineado a la derecha, `tabular-nums`) y `Acciones`.
  - Barra superior de filtros rápidos (búsqueda instantánea, filtro por categoría, filtro por moneda, filtro "Solo sin categorizar") + botón pill **Exportar mes (.xlsx)** siempre visible.

---

## 5. Sistema de Animaciones (Optimizado para iPhone 14+ a 60–120Hz)

Usamos **`motion` (Framer Motion)** y **`vaul`** apostando a fluidez de 120Hz ProMotion sin sobrecargar la CPU: animar exclusivamente propiedades GPU (`transform`, `opacity`, `clip-path`, `stroke-dashoffset`).

### 5.1 Curvas y Springs Estándar
- **`SPRING_SNAPPY`** *(tabs, pills, toggles, chips)*: `{ type: "spring", stiffness: 480, damping: 34, mass: 0.8 }`
- **`SPRING_GENTLE`** *(transición de vistas, aparición de tarjetas Bento, torta)*: `{ type: "spring", stiffness: 320, damping: 30, mass: 0.9 }`
- **`SPRING_SHEET`** *(bottom sheets y modales)*: `{ type: "spring", stiffness: 400, damping: 36 }`
- **Feedback táctil en botones y tarjetas tocables:** `whileTap={{ scale: 0.97 }}`.

### 5.2 Coreografías Clave
1. **Tab Pill deslizante:** la cápsula activa de la barra inferior iOS viaja suavemente entre ítems con `layoutId`.
2. **Cambio de mes:** al pasar de un mes a otro (`<` / `>`), los números hacen un conteo interpolado suave y el listado hace un cross-fade direccional sutil (`x: ±12px`, `opacity: 0 → 1`).
3. **Torta (Donut) interactiva:** al abrir `Análisis`, los arcos se dibujan con transición fluida; al tocar una porción (o su fila en la leyenda), ese segmento se expande radialmente (`scale: 1.04`), el centro muestra el monto y porcentaje exacto de esa categoría, y las demás porciones atenúan su opacidad suavemente.
4. **Categorización en 1 toque:** cuando hay un gasto de Apple Pay *"Sin categorizar"*, tocar un chip de categoría lo transforma con `layout` animation y actualiza los totales al instante (UI optimista).
5. **Accesibilidad:** envolver la app en `<MotionConfig reducedMotion="user">` para respetar la configuración de iOS de *Reducir movimiento*.

---

## 6. Especificación de Componentes Clave

1. **Hero Balance Card (Cajita Principal UYU):**
   - Fondo `#ffffff`, radio `24px`, borde `1px solid #e6e6e4`, padding `20px` (móvil) / `28px` (PC).
   - Arriba: etiqueta *"Disponible este mes (UYU)"* + link `Editar sueldo` en `#0071e3`.
   - Centro: monto disponible grande (`display-amount`), barra horizontal sutil de consumo (`#add2d1` sobre `#f5f5f7`, pasa a `#ff682c` solo si supera el 90% del sueldo).
   - Pie: 2 columnas compactas (`Sueldo: $U ...` · `Gastado: $U ...`).
2. **Cápsula / Cajita USD Separada:**
   - Fondo `--gradient-dusk`, radio `24px`, texto Ink `#191a17`.
   - Muestra total del mes en `US$` + cantidad de suscripciones/consumos en dólares.
3. **Banner "Sin categorizar" (Bandeja Apple Pay):**
   - Solo aparece si existen gastos con `category_id = null`.
   - Fondo `#ffffff`, borde izquierdo o badge en `#ff682c`, texto: *"Tenés X pagos de Apple Pay sin categorizar"* y chips inline para asignar categoría sin siquiera salir de Inicio.
4. **Cajita "Gastos hormiga / Innecesario":**
   - Tarjeta blanca compacta con punto `#ff682c`, muestra cuánto se fue este mes en la categoría *Innecesario* (`$U ...` y cantidad de compras ej. *"9 compras"*).
5. **Cajita Gráfica de Torta (Donut Interactivo):**
   - En `Análisis` (y preview opcional en `Inicio` PC). Toggle superior `UYU | USD` para alternar monedas sin mezclarlas. Torta con grosor limpio, centro con total del mes o categoría seleccionada, y lista ordenada debajo con barra proporcional + monto + porcentaje.
6. **Sheet de Carga Rápida (`+`):**
   - Abre teclado numérico grande con foco automático en el monto, toggle `UYU | USD` arriba a la derecha, grilla de chips táctiles para las 9 categorías, campo opcional de comercio/nota y fecha (hoy por defecto). Guardar en 2 toques.
7. **Onboarding de Calibración (Stepper animado):**
   - Barra de progreso superior minimalista en `#191a17`, tarjetas en `#ffffff` y `#ebe6dd` (Ivory) para las preguntas rápidas: Sueldo → Vivienda/Alquiler → Suscripciones (chips tocables) → Otros fijos no-NFC (Psicóloga, Medicamentos, etc.) → Conexión opcional de Apple Pay.

---

## 7. Do's & Don'ts (Guía Rápida para Futuras IAs)

### Hacer (Do)
- Usar `#f3f3f1` como fondo de pantalla y `#ffffff` con `1px solid #e6e6e4` para tarjetas ("cajitas").
- Mantener **UYU (`$U`)** y **USD (`US$`)** siempre en totales separados.
- Aplicar `.tabular-nums` en **todo** monto, porcentaje y fecha numérica.
- Respetar `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` en la PWA de iOS.
- Usar `vaul` bottom sheets en móvil para formularios de creación/edición y `motion` para transiciones suaves a 120Hz.
- Usar inputs `>= 16px` para evitar que Safari en iOS haga zoom automático al enfocar.

### Evitar (Don't)
- **No** agregar sombras difusas gruesas a tarjetas comunes (`box-shadow` pesado rompe la estética editorial).
- **No** usar negrita `font-bold (700)` en montos grandes de resumen (`display-amount` va en peso `380`–`400`).
- **No** convertir USD a UYU automáticamente ni sumarlos en un mismo número.
- **No** llenar la app de colores saturados; usar `#ff682c` solo para *Innecesario*, *Sin categorizar* o alertas de exceso.
- **No** inventar rutas o estilos fuera de `Diseño definitivo/tokens.css`.

---

## 8. Logo e Ícono de App (iOS Home Screen)

- Las propuestas visuales generadas se guardan en `Diseño definitivo/logos/`:
  - `opcion-1-billete.png`
  - `opcion-2-moneda-ink.png`
  - `opcion-3-sage-moneda.png`
  - `opcion-4-cartera.png`
- **Estado actual:** Pendiente de elección final del usuario antes de exportar los tamaños PWA (`apple-touch-icon.png` 180×180, `icon-192.png`, `icon-512.png`).
