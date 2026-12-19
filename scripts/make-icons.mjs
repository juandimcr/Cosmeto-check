// Genera los iconos PNG a partir de public/icon.svg (requiere playwright; solo se ejecuta a mano).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/icon.svg', 'utf8');
const maskable = svg.replace('<rect width="512" height="512" rx="112" fill="#0f766e"/>', '<rect width="512" height="512" fill="#0f766e"/>')
  .replace('<g ', '<g transform="translate(76 76) scale(0.7)" ');
const out = [
  ['public/icon-192.png', 192, svg], ['public/icon-512.png', 512, svg],
  ['public/icon-maskable-512.png', 512, maskable], ['public/apple-touch-icon.png', 180, maskable],
];
const browser = await chromium.launch();
for (const [file, size, markup] of out) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:transparent">${markup.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
}
await browser.close();
