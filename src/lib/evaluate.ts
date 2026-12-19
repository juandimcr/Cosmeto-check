import { getMatcher, type Matcher, type PregnancyLevel } from './matcher';
import { tokenize } from './tokenizer';

export type Level = 'none' | 'low' | 'moderate' | 'high';

/** Valor numérico de un grado: los rangos como «2-4» usan el valor alto. */
export function parseGrade(g: number | string): number {
  if (typeof g === 'number') return g;
  const nums = g.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [0];
  return Math.max(...nums);
}

/** 0 = ninguno, <2 bajo, 2–3 moderado, ≥4 alto. */
export function levelOf(grade: number): Level {
  if (grade <= 0) return 'none';
  if (grade < 2) return 'low';
  if (grade < 4) return 'moderate';
  return 'high';
}

const RANK: Record<Level, number> = { none: 0, low: 1, moderate: 2, high: 3 };
export const worst = (a: Level, b: Level): Level => (RANK[a] >= RANK[b] ? a : b);

export interface IngredientResult {
  index: number;
  name: string;
  inFirst5: boolean;
  matched: boolean;
  comedo?: { inci: string; gradeLabel: string; grade: number; level: Level; note?: string };
  irritant?: { inci: string; reason: string };
  pregnancy?: { inci: string; level: PregnancyLevel; reason: string };
}

export interface Evaluation {
  items: IngredientResult[];
  pores: { level: Level; potentiallyComedogenic: boolean; count: number; byLevel: Record<Level, number> };
  irritation: { count: number };
  pregnancy: { level: 'none' | PregnancyLevel; avoid: number; caution: number };
  unrecognized: number;
}

export function evaluateTokens(tokens: string[], matcher: Matcher = getMatcher()): Evaluation {
  const items: IngredientResult[] = tokens.map((name, index) => {
    const c = matcher.comedo.find(name);
    const i = matcher.irritant.find(name);
    const p = matcher.pregnancy.find(name);
    const grade = c ? parseGrade(c.grade) : 0;
    return {
      index,
      name,
      inFirst5: index < 5,
      matched: !!(c || i || p),
      comedo: c ? { inci: c.inci, gradeLabel: String(c.grade), grade, level: levelOf(grade), note: c.note } : undefined,
      irritant: i ? { inci: i.inci, reason: i.reason } : undefined,
      pregnancy: p ? { inci: p.inci, level: p.level, reason: p.reason } : undefined,
    };
  });

  const byLevel: Record<Level, number> = { none: 0, low: 0, moderate: 0, high: 0 };
  let level: Level = 'none';
  let potentiallyComedogenic = false;
  for (const it of items) {
    if (!it.comedo) continue;
    byLevel[it.comedo.level]++;
    level = worst(level, it.comedo.level);
    if (it.inFirst5 && (it.comedo.level === 'moderate' || it.comedo.level === 'high')) potentiallyComedogenic = true;
  }
  if (potentiallyComedogenic) level = 'high';

  const avoid = items.filter((x) => x.pregnancy?.level === 'avoid').length;
  const caution = items.filter((x) => x.pregnancy?.level === 'caution').length;

  return {
    items,
    pores: { level, potentiallyComedogenic, count: byLevel.low + byLevel.moderate + byLevel.high, byLevel },
    irritation: { count: items.filter((x) => x.irritant).length },
    pregnancy: { level: avoid ? 'avoid' : caution ? 'caution' : 'none', avoid, caution },
    unrecognized: items.filter((x) => !x.matched).length,
  };
}

export function evaluateText(text: string, matcher?: Matcher): Evaluation {
  return evaluateTokens(tokenize(text), matcher);
}
