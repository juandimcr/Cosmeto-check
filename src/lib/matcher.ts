import data from '../data/ingredients.json';
import { matchKey, normalize } from './normalize';

export type PregnancyLevel = 'avoid' | 'caution';

export interface ComedoEntry { inci: string; aliases: string[]; grade: number | string; note?: string }
export interface IrritantEntry { inci: string; aliases: string[]; reason: string }
export interface PregnancyEntry { inci: string; aliases: string[]; level: PregnancyLevel; reason: string }

export interface Database {
  comedogenic: ComedoEntry[];
  irritants: IrritantEntry[];
  pregnancy: PregnancyEntry[];
}

export interface Index<T> { find(token: string): T | undefined }

/** Limpieza previa: porcentajes, asteriscos/dagas de nota y prefijos «organic/bio». */
function cleanForMatch(base: string): string {
  return base
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/[*†‡§]+/g, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/^(?:certified\s+)?(?:organic|bio|eco|ecologico|biologico)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Variantes de búsqueda de un token: con/sin paréntesis, contenido del paréntesis y alternativas con «/». */
export function variants(token: string): string[] {
  const base = cleanForMatch(normalize(token));
  const out: string[] = [];
  const add = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); if (t && !out.includes(t)) out.push(t); };

  const withoutParens = base.replace(/\([^)]*\)/g, ' ');
  const inner = [...base.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  add(base);
  add(withoutParens);
  for (const i of inner) add(i);
  for (const v of [...out]) {
    if (v.includes('/')) for (const part of v.split('/')) add(part);
  }
  // «aqua (and) glycerin», «water & glycerin» no se parten: solo coincidencias exactas.
  return out;
}

const PRODUCT_WORDS = new Set(['oil', 'butter', 'extract', 'wax']);
// Partes de planta que no cambian de especie: «Seed/Kernel/Fruit Oil» de la misma especie se tratan igual.
const PLANT_PARTS = new Set(['seed', 'kernel', 'fruit', 'leaf', 'flower', 'bark', 'root', 'peel', 'nut', 'bud', 'stem', 'herb', 'bran', 'germ', 'whole', 'plant', 'aerial', 'parts', 'thallus', 'cera']);

/**
 * Regla de respaldo botánica (conservadora). Un token de ≥3 palabras se asimila a una entrada de la base
 * si coinciden (1) las dos primeras palabras (género + especie), (2) la última palabra (Oil, Butter, Extract o
 * Wax) y (3) el resto de palabras una vez quitadas las partes de planta (Seed, Kernel, Fruit, Leaf…).
 * Así «Helianthus Annuus Kernel Oil» usa «Helianthus Annuus Seed Oil», pero «Prunus Amygdalus Amara Oil» no usa
 * «Prunus Amygdalus Dulcis Oil» (subespecie distinta) ni un «Extract» usa un «Oil». Si dos entradas encajan,
 * no se elige ninguna: es preferible no coincidir a coincidir mal.
 */
function botanicalKey(name: string): string | undefined {
  const words = normalize(name).replace(/\([^)]*\)/g, ' ').split(/[\s/]+/).filter(Boolean);
  if (words.length < 3) return undefined;
  const last = words[words.length - 1];
  if (!PRODUCT_WORDS.has(last)) return undefined;
  if (words.slice(0, 2).some((w) => !/^[a-z]{3,}$/.test(w))) return undefined;
  const middle = words.slice(2, -1).filter((w) => !PLANT_PARTS.has(w));
  return [words[0], words[1], last, middle.join(' ')].join('|');
}

export function buildIndex<T extends { inci: string; aliases: string[] }>(entries: T[]): Index<T> {
  const map = new Map<string, T>();
  const put = (name: string, e: T) => {
    const k = matchKey(normalize(name));
    if (k && !map.has(k)) map.set(k, e);
  };
  // Prioridad: nombres INCI, luego el INCI sin el nombre común entre paréntesis, luego los alias.
  for (const e of entries) put(e.inci, e);
  for (const e of entries) put(e.inci.replace(/\([^)]*\)/g, ' '), e);
  for (const e of entries) for (const a of e.aliases) put(a, e);

  const botanical = new Map<string, T | null>();
  for (const e of entries) {
    const k = botanicalKey(e.inci);
    if (!k) continue;
    botanical.set(k, botanical.has(k) && botanical.get(k) !== e ? null : e);
  }

  return {
    find(token: string) {
      const vs = variants(token);
      for (const v of vs) {
        const hit = map.get(matchKey(v));
        if (hit) return hit;
      }
      for (const v of vs) {
        const k = botanicalKey(v);
        const hit = k ? botanical.get(k) : undefined;
        if (hit) return hit;
      }
      return undefined;
    },
  };
}

export interface Matcher {
  comedo: Index<ComedoEntry>;
  irritant: Index<IrritantEntry>;
  pregnancy: Index<PregnancyEntry>;
}

export function createMatcher(db: Database): Matcher {
  return {
    comedo: buildIndex(db.comedogenic),
    irritant: buildIndex(db.irritants),
    pregnancy: buildIndex(db.pregnancy),
  };
}

export const database = data as unknown as Database;
let defaultMatcher: Matcher | undefined;
export function getMatcher(): Matcher {
  return (defaultMatcher ??= createMatcher(database));
}
