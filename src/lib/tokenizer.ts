import { decodeEntities } from './normalize';

const SEPARATORS = [',', ';', '•', '·', '●', '▪', '|', '/'] as const;
type Sep = (typeof SEPARATORS)[number];

const LIST_START = /(?:ingredients?|ingr[eé]dients?|ingredientes|ingredienti|inci|composition|composici[oó]n|zutaten)\s*(?:list)?\s*[:：]/i;
const MAY_CONTAIN = /(?:\+\s*\/\s*-|±|\bmay\s+contain\b|\bpuede\s+contener\b|\bpuede\s+incluir\b|\bpeut\s+contenir\b|\bpueden\s+contener\b)/i;
const OPENERS = '([{';
const CLOSERS = ')]}';

/** Quita las secciones «may contain / puede contener / +/-» (colorantes opcionales). */
export function stripOptionalSections(text: string): string {
  let out = text;
  for (let guard = 0; guard < 10; guard++) {
    const m = MAY_CONTAIN.exec(out);
    if (!m) break;
    const start = m.index;
    // ¿Está dentro de un paréntesis o corchete? Entonces solo se elimina ese bloque.
    let depthStart = -1;
    let depth = 0;
    for (let i = start - 1; i >= 0; i--) {
      const c = out[i];
      if (CLOSERS.includes(c)) depth++;
      else if (OPENERS.includes(c)) {
        if (depth === 0) { depthStart = i; break; }
        depth--;
      }
    }
    if (depthStart >= 0) {
      let d = 0;
      let end = -1;
      for (let i = depthStart; i < out.length; i++) {
        if (OPENERS.includes(out[i])) d++;
        else if (CLOSERS.includes(out[i])) { d--; if (d === 0) { end = i; break; } }
      }
      out = out.slice(0, depthStart) + (end >= 0 ? out.slice(end + 1) : '');
    } else {
      out = out.slice(0, start);
    }
  }
  return out;
}

/** Texto crudo → texto de la lista (desde «Ingredientes:», sin secciones opcionales). */
export function extractList(raw: string): string {
  let t = decodeEntities(raw).replace(/\r/g, '\n');
  const m = LIST_START.exec(t);
  if (m) t = t.slice(m.index + m[0].length);
  t = stripOptionalSections(t);
  return t;
}

/** Cuenta cada separador; una coma seguida de dígito no cuenta (1,2-Hexanediol). */
export function detectSeparator(text: string): Sep | null {
  const counts = new Map<Sep, number>();
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as Sep;
    if (!SEPARATORS.includes(c)) continue;
    if (c === ',' && /\d/.test(text[i + 1] ?? '')) continue;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best: Sep | null = null;
  let bestN = 0;
  // El orden de SEPARATORS desempata (coma primero).
  for (const s of SEPARATORS) {
    const n = counts.get(s) ?? 0;
    if (n > bestN) { best = s; bestN = n; }
  }
  return best;
}

function splitOn(text: string, sep: Sep | '\n', respectParens: boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (respectParens) {
      if (OPENERS.includes(c)) depth++;
      else if (CLOSERS.includes(c) && depth > 0) depth--;
    }
    const isSep = c === sep && depth === 0 && !(sep === ',' && /\d/.test(text[i + 1] ?? ''));
    if (isSep) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  return parts;
}

const EDGE = /^[\s.:;,*•·●▪|\-–—_"'`´¨!?\\/†‡§#@~^<>=+]+|[\s.:;,*•·●▪|\-–—_"'`´¨!?\\/†‡§#@~^<>=+]+$/g;

function balanceParens(s: string): string {
  let open = 0;
  let out = '';
  for (const c of s) {
    if (c === '(') { open++; out += c; }
    else if (c === ')') { if (open > 0) { open--; out += c; } }
    else out += c;
  }
  // Paréntesis sin cerrar: se quitan los que sobran desde el final.
  while (open > 0) {
    const i = out.lastIndexOf('(');
    out = out.slice(0, i) + out.slice(i + 1);
    open--;
  }
  return out;
}

/** Limpia un token: porcentajes, puntuación en los bordes, paréntesis desbalanceados. */
export function cleanToken(t: string): string {
  let s = t.replace(/\s+/g, ' ');
  s = s.replace(/\d+(?:[.,]\d+)?\s*%/g, ' ');
  s = balanceParens(s);
  s = s.replace(EDGE, '');
  s = s.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(EDGE, '');
  return s.trim();
}

/** Tokeniza un texto de ingredientes en una lista de nombres limpios. */
export function tokenize(raw: string): string[] {
  const text = extractList(raw);
  if (!text.trim()) return [];
  const sep = detectSeparator(text);
  let parts: string[];
  if (sep) {
    parts = splitOn(text, sep, true);
    // Paréntesis mal cerrados (OCR): si casi no hay división, reintenta sin respetarlos.
    if (parts.length === 1 && text.includes(sep)) parts = splitOn(text, sep, false);
  } else {
    parts = splitOn(text, '\n', false);
  }
  return parts
    .map((p) => cleanToken(sep ? p.replace(/\n+/g, ' ') : p))
    .filter((p) => p.length >= 2 && /[\p{L}\p{N}]/u.test(p));
}
