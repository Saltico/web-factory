# Plantilla, módulos y calidad visual de las demos

Fecha: 2026-12-15. Es un análisis y un conjunto de opciones; todavía no hay nada implementado.

## 1. Estado actual

| Pieza | Dónde vive | Cómo llega a una demo |
|---|---|---|
| Plantilla base (layout, SEO, consentimiento, Hero, Button, SectionLayout) | `Saltico/astro-template`, rama `main` | `clone-template.mjs` clona solo `main` (`harness/config/template.json`) |
| Carrito / ecommerce | `astro-template`, rama `feature/ecommerce` (24 archivos, unas 2.150 líneas) | **Nunca llega.** El harness no la conoce. |
| Agendamiento | Proyecto aparte, `harness-workspace/booking-service` (Node + Google Calendar, widget embebible) | **A mano.** `BookingSection.astro` se agregó a la barbería después del build (por eso existe `.backup-pre-booking`). El harness no lo menciona. |
| Calidad de diseño | Skill `impeccable` en el harness | El agente `02-astro-builder` (Sonnet) la usa en modo degradado, sin poder lanzar sus subagentes. |

### Problemas de las ramas por funcionalidad

- `feature/ecommerce` es del 31 de octubre y `main` del 12 de noviembre. El carrito ya no tiene las mejoras de rendimiento, SEO y consentimiento de `main`. Cada arreglo nuevo en `main` aleja más la rama.
- Las ramas no se combinan: una clínica que necesite agenda **y** tienda requiere fusionar ramas a mano.
- La rama de ecommerce cambia la plantilla a servidor Node (`@astrojs/node`, `api/order.ts`, `nodemailer`). Así ya no es un sitio estático y **no funciona en GitHub Pages**, que es donde se publican las demos.

## 2. Por qué la demo se ve simple

Lo revisé en https://saltico.github.io/barberia-la-navaja-del-barrio/ (móvil):

1. **Hay un hueco blanco en "Reserva online".** El widget apunta a `http://localhost:8787`, así que en la demo publicada la sección queda vacía. Es el defecto más visible.
2. **Datos de relleno a la vista:** "Av. Ejemplo 1234", "+56912345678". Restan credibilidad frente al negocio.
3. **La estructura siempre es la misma:** hero → tarjetas → texto → horario → FAQ → CTA. La plantilla trae muy pocos bloques (un Hero y un SectionLayout), así que el agente improvisa cada sección desde cero y converge a lo genérico.
4. **No hay revisión visual antes de terminar.** El builder termina cuando `npm run build` no da errores; nadie mira capturas y corrige. `impeccable` corre degradado dentro del subagente.
5. **Las fotos son siempre las mismas:** dummy de stock, iguales para cada barbería. La regla de no usar imágenes del negocio es correcta, pero sin un banco curado por rubro todas las demos se parecen.

## 3. Lo que hace la industria (2026)

- **Registro de componentes que se copian al proyecto, no ramas.** El modelo dominante es el de shadcn: un *registry* (JSON con archivos, dependencias y variables) desde el que un CLI, o un agente vía MCP, instala piezas dentro del proyecto. El agente busca, lee la demo de la pieza y la instala con sus dependencias, en vez de inventarla. Varios registries ya publican su propio servidor MCP para agentes.
- **La IA rinde mejor ensamblando piezas documentadas que generando todo desde cero:** necesita prompts más cortos, hace menos correcciones y el resultado es más predecible. Lo generado desde cero tiende a lo genérico.
- **Lo que se critica de los constructores basados en bloques:** si el catálogo es chico, todos los sitios se parecen. Por eso los equipos combinan bloques base con personalización de marca.
- **Las Skills y los agentes guardan conocimiento** (cuándo usar qué, criterios de diseño). **El código no va en ellos:** el código vive versionado y se instala de forma determinista.

## 4. Opciones

### A. Una sola plantilla con todo, activado por flags
`main` trae agenda, carrito y todo; `site-spec.json` dice qué se queda y el builder borra el resto.
- **Pro:** una sola rama, sin desfase.
- **Contra:** la plantilla engorda; el builder tiene que *quitar* bien (si falla, queda código muerto); el carrito con servidor sigue rompiendo el modo estático.

### B. Plantilla base + registro de módulos (recomendada como base)
`main` queda liviana. Agenda, carrito y bloques de sección pasan a ser **módulos** en el mismo repo (`modules/booking`, `modules/shop`, `modules/sections/hero-split`…). Cada módulo trae un `module.json` con sus archivos, dependencias, variables de entorno, si exige servidor y una captura de ejemplo. Un script determinista del harness (`add-module.mjs`, al estilo de `shadcn add` o `astro add`) los instala según `site-spec.json` (por ejemplo `features.booking`, `features.shop`).
- **Pro:** se combinan módulos sin conflictos, los arreglos de `main` llegan a todos y la instalación es sin IA, sin costo y repetible. El ecommerce puede tener un modo **demo estático** (carrito en el navegador, sin pago) y un modo **producción** (servidor).
- **Contra:** hay que migrar el carrito y la agenda a este formato y escribir el script (trabajo inicial).

### C. Solo conocimiento en el harness (skills o agentes)
Una skill "agendamiento" explica cómo construir la sección y el agente la escribe en cada demo.
- **Pro:** rápido de hacer.
- **Contra:** el código se regenera cada vez (más tokens, resultado variable, bugs repetidos). Es lo que pasa hoy con las secciones.

### D. Mantener las ramas actuales
- **Contra:** el desfase ya es real, no se pueden combinar y no sirve para publicar demos estáticas. Desaconsejada.

### Recomendación: B + una skill delgada (ambas)

- **Código → registro de módulos en `astro-template`.** Incluye 2 o 3 variantes por tipo de sección, para que no todas las demos sean iguales.
- **Conocimiento → skill `modules`** en el harness: qué módulo usar según rubro y brief, reglas de combinación y cómo adaptar tokens de marca. Los perfiles de rubro (barbería, veterinaria) pasan a indicar módulos recomendados (`booking` en barbería y clínica, `shop` en tiendas).
- **Hook o validación:** si el spec pide `booking` o `shop`, el build falla cuando el módulo no está instalado o cuando quedan URLs `localhost` en el `dist`.
- **Agente:** no hace falta uno nuevo; `02-astro-builder` llama a `add-module.mjs` y personaliza.

## 5. Mejoras de calidad visual (independientes de la opción)

1. **Agenda en demos:** el módulo trae un modo *preview*, un calendario de muestra que funciona sin servidor. `publish.ts` se niega a publicar si el `dist` contiene `localhost`.
2. **Sin datos de relleno:** si falta la dirección o el teléfono en el spec, la sección se omite; no se inventa un ejemplo.
3. **Revisión visual obligatoria:** al final de `/lead-build`, capturas en móvil y escritorio, crítica con `impeccable` (fuera del subagente, donde no queda degradada) y una ronda de corrección.
4. **Banco de imágenes por rubro:** set curado y con licencia por rubro (varias opciones por sección), elegido según el estilo del brief. Las imágenes se siguen guardando fuera del harness.
5. **Dirección de arte en el perfil de rubro:** 2 o 3 estilos por rubro (por ejemplo "barbería clásica oscura" o "barbería urbana clara") que fijan tipografía, paleta base y variantes de sección.

## 6. Orden sugerido

1. Arreglo rápido: sin `localhost` en demos publicadas y sin datos de relleno (horas).
2. Registro de módulos + `add-module.mjs` + migrar agenda (modo preview + producción).
3. Bloques de sección con variantes + dirección de arte en perfiles.
4. Revisión visual automática en `/lead-build`.
5. Migrar el carrito a módulo (modo demo estático + modo servidor).

> El orden de esta sección fue reemplazado por el plan de la sección 8.

## 7. ¿De dónde salen los componentes? (2026-12-20)

**Aclaración:** shadcn/ui no es de Apple. Es una colección de componentes **React** (Radix + Tailwind) creada por shadcn, hoy en Vercel. Lo importante es su **formato de registry**, que se volvió un protocolo estándar: CLI `shadcn add` + servidor MCP, y otras librerías lo reutilizan para entregar componentes que no son React.

### La restricción que manda

Las demos son **Astro estático** con reglas de rendimiento estrictas: CSS inline, sin JS innecesario, en GitHub Pages. Todo componente React obliga a usar una isla con hidratación (React + ReactDOM, unos 45–60 KB extra de JS) y empeora el Lighthouse que le vendemos al cliente. Por eso las opciones React sirven solo como inspiración, no como fuente de código.

### Comparativa

| Opción | Qué entrega | Stack | Costo | Pro | Contra para nosotros |
|---|---|---|---|---|---|
| **shadcn/ui + MCP** | Primitivos (botón, diálogo, acordeón) | React | Gratis, MIT | Estándar de la industria; MCP oficial y gratis; el **formato de registry** sirve para nuestro propio catálogo | Componentes React (hidratación); son primitivos de app, no secciones de landing |
| **21st.dev (21st MCP, ex Magic MCP)** | Catálogo de más de 12.000 componentes + **generación** por API hospedada | React/TS + shadcn + Tailwind | 100 créditos/mes gratis, luego pago por uso o plan | Mucha variedad visual, rápido para explorar | React; cada uso consume créditos; la generación ocurre en un servicio externo (resultado no repetible, dependencia de terceros, la API key se reseteó en el cambio de nombre); calidad dispareja entre autores |
| **Magic UI / Aceternity** | Efectos y animaciones vistosas | React + Framer Motion | Gratis / Pro de pago | Efecto "wow" | React y mucho JS; animaciones pesadas en móvil; todos los sitios hechos con IA usan los mismos efectos |
| **Starwind UI** | 55 componentes copiados al proyecto con su CLI | **Astro nativo** (sin React), Tailwind | Gratis, MIT | Encaja con el stack; accesibles; el código queda en el proyecto | Son primitivos, no secciones; CLI propio (no shadcn) |
| **fulldev/ui** | Componentes y **bloques** Astro | **Astro nativo**, registry compatible con shadcn | Gratis | Usa el CLI y el MCP de shadcn sin React; trae bloques de landing | Catálogo más chico; al actualizar no se reemplazan los archivos ya copiados |
| **bejamas/ui** | Componentes | **Astro nativo**, Tailwind v4, registry shadcn | Gratis, MIT | Igual que fulldev; de una agencia Astro reconocida | Proyecto joven |
| **daisyUI + Blueprint MCP** | Clases CSS + **temas**; Blueprint genera páginas | CSS puro (plugin Tailwind) | daisyUI gratis; **Blueprint con licencia de pago** | Cero JS; los temas calzan con "estilos por rubro" | Estética reconocible "daisy"; el MCP útil es de pago |
| **Google Stitch (MCP)** | Diseño de pantallas con IA, exporta HTML/Tailwind | Exploración visual | Gratis (Labs) | Sirve para generar una **referencia visual** antes de construir | El código exportado es un andamio: falla en accesibilidad y trae valores fijos; no es una fuente de componentes |
| **Registry propio (opción B)** | Nuestros módulos y bloques de sección | Astro nativo, formato shadcn | Gratis (tiempo nuestro) | Control total, determinista, sin JS extra; se adapta a rubros chilenos; versionado con la plantilla | Hay que diseñar y mantener los bloques |

### Lo que más pesa para la calidad del diseño

Ninguna librería entrega por sí sola un sitio de barbería atractivo. Los primitivos (botones, acordeones) son la parte fácil. La diferencia la hacen:
1. **Bloques de sección con buena composición** (hero, servicios, galería, reseñas, agenda, ubicación) en varias variantes.
2. **Dirección de arte por rubro:** tipografía, paleta, ritmo y fotografía.
3. **Revisión visual con capturas** antes de dar la demo por terminada.

### Recomendación

**Registry propio en formato shadcn, con piezas Astro nativas:**
- **Primitivos:** partir de Starwind o fulldev/bejamas (MIT), copiados y adaptados a los tokens de la plantilla. No se escriben desde cero.
- **Bloques y módulos** (agenda, tienda, secciones): propios, con 2–3 variantes por tipo de sección, captura y metadatos (rubro, estilo).
- **MCP gratis:** el CLI y el MCP oficial de shadcn sirven para nuestro registry (`registry.json` publicado en GitHub Pages o leído localmente), así que los agentes pueden buscar e instalar bloques sin servicios de pago.
- **Inspiración, no código:** 21st.dev y Stitch pueden usarse puntualmente para explorar ideas de bloques, pero lo que entra al registry se reescribe en Astro.
- **daisyUI:** no por ahora. Solo convendría si quisiéramos su sistema de temas, y eso ya lo resuelven los tokens propios.

## 8. Plan para mejorar el diseño de las demos

| Fase | Qué | Dónde | Resultado visible |
|---|---|---|---|
| **0. Arreglos rápidos** | Bloquear la publicación si el `dist` contiene `localhost`; omitir secciones sin datos (sin "Av. Ejemplo"); la agenda en modo *preview* estático | Prospector `publish.ts`, builder | Sin huecos ni datos falsos en demos publicadas |
| **1. Base del registry** | `registry.json` (formato shadcn) en astro-template; script `add-module.mjs` en el harness (o `shadcn add` local); `features.booking` / `features.shop` en el schema del spec; migrar la agenda como primer módulo | astro-template + harness | La agenda llega sola cuando el rubro la pide |
| **2. Bloques de sección** | 6 tipos (hero, servicios, galería, reseñas, horario/ubicación, CTA) × 2–3 variantes, con captura y metadatos; primitivos adaptados de Starwind/fulldev | astro-template | Las demos dejan de tener todas la misma estructura |
| **3. Dirección de arte** | 2–3 estilos por rubro en el perfil (tipografías, paleta base, variantes de bloque preferidas, tono de fotos); el spec elige un estilo y los bloques | Prospector (perfiles) + schema del spec + architect | Cada rubro con una identidad propia y coherente |
| **4. Revisión visual** | Al final de `/lead-build`: capturas en móvil y escritorio, crítica con `impeccable` en el hilo principal (no degradada), una ronda de corrección, puntaje mínimo | harness (`lead-build.md`) | Se detectan huecos, contraste y ritmo antes de publicar |
| **5. Banco de imágenes** | Set curado con licencia por rubro y estilo, fuera del harness; el spec elige del banco | carpeta fuera del harness | Fotos distintas y coherentes con el estilo |
| **6. Tienda como módulo** | Migrar `feature/ecommerce` a módulo con modo demo (carrito en el navegador, sin pago) y modo servidor | astro-template | Demos de tiendas en GitHub Pages |

Orden recomendado: **0 → 1 → 2 → 4 → 3 → 5 → 6**. La revisión visual va antes que la dirección de arte porque detecta problemas en cualquier demo con poco esfuerzo.

## Fuentes

- [shadcn — MCP server](https://ui.shadcn.com/docs/mcp)
- [shadcn — Registry MCP](https://ui.shadcn.com/docs/registry/mcp)
- [shadcn CLI 3.0 y MCP (changelog)](https://ui.shadcn.com/docs/changelog/2025-08-cli-3-mcp)
- [Marmelab — Bring MCP support to your shadcn registry](https://marmelab.com/blog/2025/08/19/shadcn-admin-kit-mcp.html)
- [DEV — shadcn CLI v4 turned every component library into a payload](https://dev.to/davekurian/shadcn-cli-v4-just-turned-every-component-library-into-a-payload-2lkl)
- [Telerik — Do component libraries still matter in the age of AI](https://www.telerik.com/blogs/do-component-libraries-still-matter-age-ai)
- [Elementor — The state of AI web design in 2026](https://elementor.com/blog/?p=152057)
- [21st MCP — UI components for AI coding agents](https://21st.dev/mcp.md)
- [21st.dev — Magic Chat/MCP pricing](https://help.21st.dev/magic-chat/pricing)
- [mcp.directory — 21st.dev Magic MCP guide 2026](https://mcp.directory/blog/21st-dev-magic-mcp-complete-guide-2026)
- [Starwind UI (Astro themes)](https://astro.build/themes/details/starwind-ui/)
- [Fulldev UI — instalación](https://ui.full.dev/docs/installation)
- [Bejamas — Introducing bejamas/ui](https://bejamas.com/blog/introducing-bejamas-ui-an-astro-native-component-library)
- [shadcn/ui — instalación en Astro](https://ui.shadcn.com/docs/installation/astro)
- [daisyUI — MCP](https://daisyui.com/docs/mcp/)
- [daisyUI — Blueprint](https://daisyui.com/blueprint/)
- [Google — Stitch](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-ai-ui-design/)
- [Google Codelab — Design-to-code con Stitch MCP](https://codelabs.developers.google.com/design-to-code-with-antigravity-stitch)
