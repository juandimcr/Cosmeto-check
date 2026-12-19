import { describe, it, expect } from 'vitest';
import { getMatcher, variants, createMatcher } from '../src/lib/matcher';

const m = getMatcher();

describe('variants', () => {
  it('con y sin paréntesis y contenido', () => {
    const v = variants('Aqua (Water)');
    expect(v).toContain('aqua (water)');
    expect(v).toContain('aqua');
    expect(v).toContain('water');
  });
  it('expande alternativas con barra', () => {
    expect(variants('Aqua/Water/Eau')).toEqual(expect.arrayContaining(['aqua', 'water', 'eau']));
  });
});

describe('matcher', () => {
  it('coincidencia exacta e ignorando acentos/mayúsculas', () => {
    expect(m.comedo.find('ISOPROPYL MYRISTATE')?.grade).toBe(5);
    expect(m.comedo.find('Ácido Hialurónico')?.inci).toBe('Hyaluronic Acid');
  });
  it('con y sin espacios / guiones', () => {
    expect(m.comedo.find('cetearylalcohol')?.inci).toBe('Cetearyl Alcohol');
    expect(m.comedo.find('Laureth 4')?.inci).toBe('Laureth-4');
    expect(m.comedo.find('laureth4')?.inci).toBe('Laureth-4');
  });
  it('con paréntesis botánicos', () => {
    expect(m.comedo.find('Cocos Nucifera (Coconut) Oil')?.grade).toBe(4);
    expect(m.comedo.find('Cocos Nucifera Oil')?.grade).toBe(4);
    expect(m.comedo.find('Butyrospermum Parkii (Shea) Butter')?.inci).toBe('Butyrospermum Parkii Butter');
  });
  it('alias en español e inglés', () => {
    expect(m.comedo.find('aceite de coco')?.inci).toBe('Cocos Nucifera Oil');
    expect(m.comedo.find('Cocoa Butter')?.grade).toBe(4);
  });
  it('alternativas con barra', () => {
    expect(m.irritant.find('Parfum/Fragrance')?.inci).toBe('Parfum');
    expect(m.irritant.find('Parfum (Fragrance)')?.inci).toBe('Parfum');
  });
  it('1,2-hexanediol coincide solo consigo mismo, no con fragmentos', () => {
    expect(m.comedo.find('1,2-Hexanediol')?.inci).toBe('1,2-Hexanediol');
    expect(m.comedo.find('1,2')).toBeUndefined();
    expect(m.comedo.find('2-Hexanediol')).toBeUndefined();
  });
  it('desconocidos', () => {
    expect(m.comedo.find('Xyzzy Plorbo Extract')).toBeUndefined();
    expect(m.pregnancy.find('Aqua')).toBeUndefined();
  });
  it('embarazo', () => {
    expect(m.pregnancy.find('Retinyl Palmitate')?.level).toBe('avoid');
    expect(m.pregnancy.find('Benzophenone-3')?.inci).toBe('Oxybenzone');
  });
  it('usa una base de datos inyectada', () => {
    const mm = createMatcher({ comedogenic: [{ inci: 'Foo Bar', aliases: ['fb'], grade: '2-4' }], irritants: [], pregnancy: [] });
    expect(mm.comedo.find('FB')?.inci).toBe('Foo Bar');
  });
});
