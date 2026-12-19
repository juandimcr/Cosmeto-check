// Copia el worker, el núcleo y los datos de idioma de Tesseract.js desde node_modules a public/ocr
// para servirlos desde el propio sitio (sin CDN de terceros).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => resolve(root, 'node_modules', p);
const out = resolve(root, 'public/ocr');
mkdirSync(out, { recursive: true });

const files = [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
  ['@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz', 'lang/spa.traineddata.gz'],
];
for (const [src, dst] of files) {
  const from = nm(src);
  if (!existsSync(from)) throw new Error('Falta ' + from + ' (ejecuta npm install)');
  const to = resolve(out, dst);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}
console.log('OCR assets copiados a public/ocr');
