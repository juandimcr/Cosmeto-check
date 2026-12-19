# Análisis de ComedoCheck (skinclaireroutine.com/comedocheck) y especificación de CosmetoCheck

Fecha del análisis: 2026-12-19. Se cargó la página en un iPhone 13 emulado y en escritorio (1366×850),
se probó el flujo «pegar ingredientes → analizar» y se leyó el JavaScript público de la página.
Capturas en `docs/referencia/`.

## 1. Qué hace la herramienta original

Tres formas de entrada:

1. **Buscar un producto** por nombre o marca (`/api/v1/comedocheck/products?term=…`, base de datos propia).
2. **Pegar la lista INCI** en un textarea → botón «Analizar ingredientes».
3. **Foto de la etiqueta**: recortar → revisar → subir → OCR en servidor
   (`POST api.skinclaireroutine.com/api/v1/analyzer/extract-ingredients`) → editar el texto → analizar.

El resultado da tres veredictos y un detalle por ingrediente:

| Bloque | Lógica |
|---|---|
| **Comedogenicidad** | Escala 0–5 (algunos valores son rangos, «1-2», «2-4»; se usa el valor alto). Nivel: <2 bajo (amarillo), 2–3 moderado (naranja), ≥4 alto (rojo). Si alguno de los **5 primeros ingredientes** es moderado o alto → «potencialmente comedogénico» (riesgo alto). Si no, el riesgo global es el peor nivel encontrado. Sin coincidencias → «no se encontraron ingredientes comedogénicos». |
| **Irritantes** | Lista plana (perfumes, alcohol denat., aceites esenciales, etc.). Si hay alguno → «puede ser irritante en ciertas pieles». |
| **Embarazo** | Lista de no aptos (retinoides, ciertos filtros químicos, parabenos, ftalatos, liberadores de formaldehído…) + diccionario de sinónimos ES/EN → INCI. |
| **Detalle** | Cada ingrediente de la lista con chips: comedogénico (grado y color), irritante, no apto embarazo. |

Normalización del texto que hace el original (merece la pena copiar la idea, no el código):

- Decodifica entidades HTML y pasa a minúsculas.
- **Detecta el separador**: el signo de puntuación más frecuente del texto (normalmente «,», a veces «•», «/», «;» o «·»).
  Una coma seguida de dígito no separa (`1,2-Hexanediol`).
- Recorta puntuación al principio y final de cada token y descarta tokens de menos de 2 caracteres.
- Busca cada token **con y sin el contenido entre paréntesis** (`Aqua (Water)` → `aqua`, `water`), con y sin espacios
  (`cetearyl alcohol` / `cetearylalcohol`) y expandiendo alternativas con barra (`Aqua/Water/Eau`).
- Coincidencia exacta tras normalizar (no hay coincidencia parcial ni difusa).

## 2. Problemas de UX observados (sobre todo en móvil)

1. **La herramienta queda bajo el pliegue.** En iPhone 13 el textarea empieza en y≈835 px con un viewport de 844 px:
   antes hay banner de cupón, cabecera, logotipo gigante, píldora, titular de tres líneas, párrafo y dos insignias.
2. **Modal sobre modal.** Al pulsar «Analizar» el resultado se abre en un modal y, encima, otro modal de
   «¡Crea tu cuenta!» lo tapa por completo (captura `mobile-3-after.png`).
3. **Botón flotante (corazón)** fijo en la esquina inferior derecha que tapa texto y el botón «Seleccionar imagen».
4. **Página kilométrica**: 8 730 px de alto en móvil (tendencias, foro, tablas, referencias, footer duplicado…).
5. **Depende del servidor** para analizar y para el OCR: si la API tarda o falla no hay resultado, aunque la
   lógica de análisis ya existe en el cliente.
6. **Errores visibles**: «Consulta la clasificación comedogénica de 0 ingredientes» y contadores «0 levemente /
   0 moderadamente / 0 altamente» (la tabla se carga tarde).
7. Placeholder del buscador cortado («Busca un producto o marc»), textarea pequeño, botón «Seleccionar imagen»
   con el texto desbordando el borde.
8. Publicidad (AdSense), Microsoft Clarity, cupón promocional fijo arriba y registro empujado en cada paso.
9. El resultado no se puede compartir ni guardar, y no hay historial sin cuenta.

## 3. Propuesta: CosmetoCheck

Nombre de trabajo **CosmetoCheck** (como el repositorio). Diseño propio, nada de la paleta rosa/crema ni de la
tipografía del original. Sin cuentas, sin anuncios, sin seguimiento.

### Principios
- **Móvil primero**: el campo de ingredientes y el botón de cámara visibles sin hacer scroll en un móvil de 360×640.
- **Todo en el cliente**: análisis instantáneo, funciona sin conexión (PWA instalable).
- **El resultado es una página, no un modal**: se puede volver atrás, compartir por URL y guardar en el historial.
- **Una acción principal por pantalla**; la información educativa va en una sección aparte.

### Pantallas
1. **Inicio / Analizar**: cabecera mínima; pestañas segmentadas *Pegar* · *Foto* · *Buscar*; textarea grande
   con autoajuste, botón «Pegar del portapapeles», botón «Analizar» fijo abajo (zona del pulgar), respetando
   `safe-area-inset`. Debajo, enlaces al historial y a «¿Cómo se interpreta?».
2. **Resultado** (`#/r/<lista codificada>`): tarjeta de veredicto global (semáforo + frase), tres tarjetas
   (Poros · Irritación · Embarazo), filtros rápidos (Todos / Comedogénicos / Irritantes / Embarazo) y lista de
   ingredientes en orden, con los 5 primeros marcados, chips de color y detalle desplegable. Botones Compartir
   (Web Share API, con copia al portapapeles si no existe), Editar lista y Nuevo análisis.
3. **Foto**: `<input type="file" accept="image/*" capture="environment">`, OCR en el navegador con Tesseract.js
   (eng + spa, cargado bajo demanda y servido desde el propio sitio), barra de progreso, y el texto reconocido
   vuelve al textarea para revisarlo antes de analizar.
4. **Buscar producto**: Open Beauty Facts (base abierta, CORS) por nombre o código de barras; al elegir un
   producto se rellena el textarea con su `ingredients_text`. Mensaje claro si no hay conexión o resultados.
5. **Historial**: últimos 30 análisis en `localStorage`, con nombre opcional, borrar uno o todos.
6. **Guía / Base de datos**: escala 0–5, buscador de ingredientes con filtro por nivel, avisos y referencias.

### Base de datos de ingredientes
Propia, en JSON versionado dentro del repo (`src/data/`), construida a partir de las clasificaciones publicadas
(Fulton 1976 y 1984, Morris y Kwan 1983, Draelos y DiNardo 2006). **No se copia la base de datos del sitio
original.** Cada entrada: `inci`, `aliases[]` (ES/EN/nombres comerciales), `comedogenic` (0–5 o rango),
`irritant` (bool + motivo), `pregnancy` (`avoid` | `caution` | null + motivo), `note`.

### Técnica
- Vite + TypeScript + Preact (ligero, unos 4 kB), CSS propio con variables, modo claro y oscuro (`prefers-color-scheme`).
- Rutas por hash (funciona en cualquier hosting estático, incluido GitHub Pages).
- `vite-plugin-pwa` para el manifiesto y el service worker.
- Tests con Vitest del tokenizador y del motor de evaluación.
- Objetivos: Lighthouse móvil ≥ 95 en rendimiento y accesibilidad, JS inicial < 60 kB gzip (Tesseract aparte y bajo demanda),
  objetivos táctiles ≥ 44 px, contraste AA, `inputmode`/`autocapitalize="off"` en el textarea.

### Aviso legal
Resultados orientativos; la comedogenicidad depende de la concentración, la fórmula y cada piel. No sustituye
a un dermatólogo. Visible en el resultado, sin tapar nada.
