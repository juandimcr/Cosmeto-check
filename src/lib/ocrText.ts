const START = /(?:ingredients?|ingr[eé]dients?|ingredientes|inci|composici[oó]n|composition)\s*[:：.]/i;

/** Limpia el texto devuelto por el OCR: junta palabras partidas, colapsa saltos de línea y parte de «Ingredientes:». */
export function cleanOcrText(raw: string): string {
  let t = raw.replace(/\r/g, '');
  t = t.replace(/(\p{L})[-‐‑–]\s*\n\s*(\p{L})/gu, '$1$2'); // guion de fin de línea
  t = t.replace(/\s*\n\s*/g, ' ');
  t = t.replace(/\s{2,}/g, ' ').trim();
  // Errores típicos: «, » pegado, puntos por comas entre palabras en mayúscula no se tocan.
  const m = START.exec(t);
  if (m) t = t.slice(m.index + m[0].length).trim();
  return t;
}
