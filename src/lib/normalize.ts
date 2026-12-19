const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', middot: '·', bull: '•',
};

/** Decodifica entidades HTML básicas (nombradas y numéricas) sin usar el DOM. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/** Minúsculas, sin acentos, guiones unificados y espacios colapsados. */
export function normalize(s: string): string {
  return decodeEntities(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
}

/** Clave laxa: solo letras y dígitos (ignora espacios, guiones, etc.). */
export function looseKey(normalized: string): string {
  return normalized.replace(/[^a-z0-9]/g, '');
}

/**
 * Clave de coincidencia: como looseKey, pero además ignora «and», «(and)» y «&»
 * («Aqua (and) Glycerin» y «Aqua & Glycerin» comparten clave).
 */
export function matchKey(normalized: string): string {
  return looseKey(normalized.replace(/\(\s*and\s*\)|\band\b|&/g, ' '));
}
