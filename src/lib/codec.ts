// Codificación compacta y segura para URL (LZW de ancho variable + base64url). Sin dependencias.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

function fromBase64Url(s: string): Uint8Array {
  const vals = [...s].map((c) => B64.indexOf(c));
  if (vals.some((v) => v < 0)) throw new Error('base64url inválido');
  const out: number[] = [];
  for (let i = 0; i < vals.length; i += 4) {
    const n = (vals[i] << 18) | ((vals[i + 1] ?? 0) << 12) | ((vals[i + 2] ?? 0) << 6) | (vals[i + 3] ?? 0);
    out.push((n >> 16) & 255);
    if (i + 2 < vals.length) out.push((n >> 8) & 255);
    if (i + 3 < vals.length) out.push(n & 255);
  }
  return Uint8Array.from(out);
}

const MAX_BITS = 12;

function lzwCompress(data: Uint8Array): Uint8Array {
  const dict = new Map<string, number>();
  let next = 256;
  let bits = 9;
  let buf = 0;
  let nbuf = 0;
  const out: number[] = [];
  const emit = (code: number) => {
    buf |= code << nbuf;
    nbuf += bits;
    while (nbuf >= 8) { out.push(buf & 255); buf >>>= 8; nbuf -= 8; }
  };
  let w = '';
  for (const b of data) {
    const c = String.fromCharCode(b);
    const wc = w + c;
    if (wc.length === 1 || dict.has(wc)) { w = wc; continue; }
    emit(w.length === 1 ? w.charCodeAt(0) : dict.get(w)!);
    if (next < 1 << MAX_BITS) {
      dict.set(wc, next++);
      if (next > 1 << bits && bits < MAX_BITS) bits++;
    }
    w = c;
  }
  if (w) emit(w.length === 1 ? w.charCodeAt(0) : dict.get(w)!);
  if (nbuf > 0) out.push(buf & 255);
  return Uint8Array.from(out);
}

function lzwDecompress(data: Uint8Array, length: number): Uint8Array {
  const dict: string[] = [];
  for (let i = 0; i < 256; i++) dict.push(String.fromCharCode(i));
  let bits = 9;
  let buf = 0;
  let nbuf = 0;
  let pos = 0;
  const read = (): number | null => {
    while (nbuf < bits) {
      if (pos >= data.length) return null;
      buf |= data[pos++] << nbuf;
      nbuf += 8;
    }
    const code = buf & ((1 << bits) - 1);
    buf >>>= bits;
    nbuf -= bits;
    return code;
  };
  let out = '';
  let prev: string | null = null;
  // El codificador añade una entrada por código emitido salvo el primero; el decodificador va un paso por detrás.
  while (out.length < length) {
    const code = read();
    if (code === null) break;
    let entry: string;
    if (code < dict.length) entry = dict[code];
    else if (prev !== null && code === dict.length) entry = prev + prev[0];
    else throw new Error('LZW inválido');
    out += entry;
    if (prev !== null && dict.length < 1 << MAX_BITS) dict.push(prev + entry[0]);
    prev = entry;
    // Ancho para la siguiente lectura (el codificador ya habrá añadido una entrada más que nosotros).
    if (dict.length + 1 > 1 << bits && bits < MAX_BITS) bits++;
  }
  return Uint8Array.from([...out].map((c) => c.charCodeAt(0)));
}

const utf8 = new TextEncoder();
const utf8d = new TextDecoder();

/** Texto → cadena URL-safe. Prefijo «0» = sin comprimir, «1» = LZW (se elige la más corta). */
export function encodeList(text: string): string {
  const bytes = utf8.encode(text);
  const raw = '0' + toBase64Url(bytes);
  const lz = '1' + bytes.length.toString(36) + '.' + toBase64Url(lzwCompress(bytes));
  return lz.length < raw.length ? lz : raw;
}

export function decodeList(s: string): string {
  const mode = s[0];
  const body = s.slice(1);
  if (mode === '0') return utf8d.decode(fromBase64Url(body));
  if (mode === '1') {
    const dot = body.indexOf('.');
    const len = parseInt(body.slice(0, dot), 36);
    return utf8d.decode(lzwDecompress(fromBase64Url(body.slice(dot + 1)), len));
  }
  throw new Error('Formato desconocido');
}
