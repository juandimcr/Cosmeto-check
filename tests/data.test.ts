import { describe, it, expect } from 'vitest';
import { database, getMatcher } from '../src/lib/matcher';
import { matchKey, normalize } from '../src/lib/normalize';
import { parseGrade } from '../src/lib/evaluate';

const strip = (s: string) => s.replace(/\([^)]*\)/g, ' ');
const keys = (e: { inci: string; aliases: string[] }) => new Set([matchKey(normalize(e.inci)), matchKey(normalize(strip(e.inci))), ...e.aliases.map((a) => matchKey(normalize(a)))].filter(Boolean));

describe('base de datos: tamaño', () => {
  it('cubre al menos el mínimo previsto', () => {
    expect(database.comedogenic.length).toBeGreaterThanOrEqual(600);
    expect(database.irritants.length).toBeGreaterThanOrEqual(120);
    expect(database.pregnancy.length).toBeGreaterThanOrEqual(80);
  });
});

describe('base de datos: validez', () => {
  it('INCI únicos y ningún nombre/alias apunta a dos entradas', () => {
    for (const [name, list] of Object.entries({ comedogenic: database.comedogenic, irritants: database.irritants, pregnancy: database.pregnancy })) {
      const owner = new Map<string, string>();
      const clashes: string[] = [];
      for (const e of list) {
        for (const k of keys(e)) {
          const o = owner.get(k);
          if (o !== undefined && o !== e.inci) clashes.push(`${name}: «${k}» → ${o} / ${e.inci}`);
          else owner.set(k, e.inci);
        }
      }
      expect(clashes, clashes.join('\n')).toEqual([]);
    }
  });
  it('grados 0-5 o rangos válidos', () => {
    for (const e of database.comedogenic) {
      const g = e.grade;
      if (typeof g === 'number') expect(Number.isInteger(g) && g >= 0 && g <= 5, e.inci).toBe(true);
      else {
        expect(g, e.inci).toMatch(/^[0-5]-[0-5]$/);
        const [a, b] = g.split('-').map(Number);
        expect(a <= b, e.inci).toBe(true);
      }
      expect(parseGrade(g)).toBeGreaterThanOrEqual(0);
      expect(e.inci.trim()).not.toBe('');
      expect(Array.isArray(e.aliases)).toBe(true);
    }
  });
  it('irritantes y embarazo con motivo y nivel válidos', () => {
    for (const e of database.irritants) { expect(e.inci.trim(), e.inci).not.toBe(''); expect(e.reason.trim().length, e.inci).toBeGreaterThan(5); }
    for (const e of database.pregnancy) {
      expect(['avoid', 'caution'], e.inci).toContain(e.level);
      expect(e.reason.trim().length, e.inci).toBeGreaterThan(5);
    }
  });
  it('cada entrada se encuentra por su propio nombre', () => {
    const m = getMatcher();
    for (const e of database.comedogenic) expect(m.comedo.find(e.inci)?.inci, e.inci).toBe(e.inci);
    for (const e of database.irritants) expect(m.irritant.find(e.inci)?.inci, e.inci).toBe(e.inci);
    for (const e of database.pregnancy) expect(m.pregnancy.find(e.inci)?.inci, e.inci).toBe(e.inci);
  });
});

describe('ingredientes realistas', () => {
  const REAL = [
    // hidratante
    'Aqua', 'Glycerin', 'Caprylic/Capric Triglyceride', 'Butyrospermum Parkii (Shea) Butter', 'Cetearyl Alcohol', 'Dimethicone',
    'Squalane', 'Sodium Hyaluronate', 'Panthenol', 'Allantoin', 'Tocopherol', 'Xanthan Gum', 'Carbomer', 'Phenoxyethanol', 'Ethylhexylglycerin',
    // protector solar
    'Zinc Oxide', 'Titanium Dioxide', 'Octocrylene', 'Avobenzone', 'Homosalate', 'Ethylhexyl Salicylate', 'Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine',
    // sérum
    'Niacinamide', 'Ascorbic Acid', 'Retinol', 'Propanediol', 'Pentylene Glycol', 'Centella Asiatica Extract', 'Madecassoside', 'Snail Secretion Filtrate',
    'Bifida Ferment Lysate', 'Camellia Sinensis Leaf Extract', 'Adenosine', 'Sodium PCA',
    // base de maquillaje
    'Cyclopentasiloxane', 'Talc', 'Mica', 'Nylon-12', 'Silica', 'Iron Oxides', 'CI 77891', 'Kaolin', 'Bismuth Oxychloride',
    // limpiador
    'Cocamidopropyl Betaine', 'Sodium Laureth Sulfate', 'Decyl Glucoside', 'Polysorbate 20', 'Citric Acid', 'Sodium Chloride', 'Disodium EDTA',
    'Parfum', 'Limonene', 'Linalool', 'Benzyl Alcohol', 'Sodium Benzoate', 'Potassium Sorbate',
  ];
  it('todos se reconocen en alguna lista', () => {
    const m = getMatcher();
    const missing = REAL.filter((n) => !(m.comedo.find(n) || m.irritant.find(n) || m.pregnancy.find(n)));
    expect(missing).toEqual([]);
  });
  it('los modernos suaves dan grado bajo, no «sin datos»', () => {
    const m = getMatcher();
    for (const n of ['Niacinamide', 'Panthenol', 'Madecassoside', 'Snail Secretion Filtrate', 'Bifida Ferment Lysate', 'Nylon-12', 'Kaolin']) {
      expect(parseGrade(m.comedo.find(n)!.grade), n).toBeLessThanOrEqual(1);
    }
  });
  it('clásicos de riesgo siguen marcados', () => {
    const m = getMatcher();
    expect(parseGrade(m.comedo.find('Isopropyl Myristate')!.grade)).toBe(5);
    expect(parseGrade(m.comedo.find('Cocos Nucifera (Coconut) Oil')!.grade)).toBeGreaterThanOrEqual(4);
    expect(parseGrade(m.comedo.find('Triticum Vulgare (Wheat) Germ Oil')!.grade)).toBe(5);
  });
});
