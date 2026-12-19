import data from '../data/ingredients.json';
import { looseKey, normalize } from './normalize';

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

/** Variantes de búsqueda de un token: con/sin paréntesis, contenido del paréntesis y alternativas con «/». */
export function variants(token: string): string[] {
  const base = normalize(token);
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

export function buildIndex<T extends { inci: string; aliases: string[] }>(entries: T[]): Index<T> {
  const map = new Map<string, T>();
  const put = (name: string, e: T) => {
    const k = looseKey(normalize(name));
    if (k && !map.has(k)) map.set(k, e);
  };
  // Primero los nombres INCI (prioridad), luego los alias.
  for (const e of entries) put(e.inci, e);
  for (const e of entries) for (const a of e.aliases) put(a, e);
  return {
    find(token: string) {
      for (const v of variants(token)) {
        const hit = map.get(looseKey(v));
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
