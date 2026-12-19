# CosmetoCheck

Analiza la lista de ingredientes (INCI) de un cosmético y te dice, en el momento y sin salir de tu móvil, si es **potencialmente comedogénico**, si contiene **irritantes** habituales y si incluye ingredientes que se **evitan en el embarazo**.

Todo ocurre en tu navegador: sin cuentas, sin anuncios, sin seguimiento y con funcionamiento sin conexión (PWA instalable).

## Funciones

- **Tres formas de entrada**: pegar el texto, hacer una **foto** de la etiqueta (OCR en el navegador con Tesseract.js, cargado solo al abrir esa pestaña y servido desde el propio sitio) o **buscar** un producto por nombre o código de barras en [Open Beauty Facts](https://world.openbeautyfacts.org).
- **Resultado como página** (`#/r/<lista codificada>`): veredicto global, resumen de poros / irritación / embarazo, filtros, lista ordenada con los 5 primeros marcados, chips de color y detalle desplegable. Se puede **compartir** por URL.
- **Historial** de los últimos 30 análisis (solo en `localStorage`).
- **Guía** con la escala 0-5, tabla de ingredientes con buscador y filtros, avisos y referencias.
- Móvil primero, modo claro/oscuro, accesible (HTML semántico, foco visible, `aria-live`, contraste AA).

## Cómo funciona la evaluación

- Escala 0-5; los rangos («2-4») usan el valor alto. Bajo < 2, moderado 2-3, alto ≥ 4 (0 = sin riesgo).
- Si alguno de los **5 primeros ingredientes** es moderado o alto → «potencialmente comedogénico» (riesgo alto). Si no, el riesgo global es el del peor ingrediente.
- Irritantes y embarazo (evitar / precaución) son veredictos independientes.
- El tokenizador detecta el separador más frecuente, respeta `1,2-Hexanediol`, quita `may contain / puede contener / +/-`, y el buscador ignora acentos, mayúsculas, espacios y guiones, acepta paréntesis (`Aqua (Water)`), alternativas con barra (`Aqua/Water/Eau`) y alias en español e inglés.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # pruebas unitarias (Vitest)
npm run build    # compila a dist/ (tsc + vite build + service worker)
npm run preview  # sirve dist/
```

`npm run dev` y `npm run build` copian antes a `public/ocr/` (ignorado por git) el worker, el núcleo WASM y los datos de idioma `eng` y `spa` de Tesseract.js desde `node_modules`, por lo que no se usa ningún CDN en tiempo de ejecución.

Estructura: `src/lib/` (tokenizador, matcher, evaluación, códec de URL, OCR, Open Beauty Facts, historial), `src/data/ingredients.json` (base de datos), `src/pages/` y `src/components/` (interfaz Preact), `tests/`, `docs/` (análisis y capturas).

## Despliegue

El resultado es 100 % estático (`dist/`). Con `base: './'` funciona en cualquier hosting, incluidos subdirectorios de **GitHub Pages**, y el enrutado por hash no necesita configurar redirecciones. Sube el contenido de `dist/` o usa una acción de Pages que ejecute `npm ci && npm run build`.

## Datos

`src/data/ingredients.json` (más de 1.000 ingredientes con grado de comedogenicidad, unos 165 irritantes y 125 avisos de embarazo) es una compilación propia a partir de las clasificaciones publicadas de comedogenicidad (Fulton 1976 y 1984; Morris y Kwan 1983; Draelos y DiNardo 2006; Lab Muffin 2019), más listas de irritantes y de ingredientes a evitar en el embarazo con su motivo. Los valores son aproximados y pueden diferir entre fuentes. Los datos de productos vienen de Open Beauty Facts (ODbL) y pueden estar incompletos.

## Aviso

Los resultados son orientativos: la comedogenicidad depende de la concentración, de la fórmula completa y de cada piel, y las escalas proceden de estudios antiguos. Esta herramienta no sustituye el consejo de un dermatólogo ni de tu médico, especialmente durante el embarazo.
