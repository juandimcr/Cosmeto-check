import { describe, it, expect } from 'vitest';
import { createMatcher, getMatcher, variants } from '../src/lib/matcher';
import { evaluateText } from '../src/lib/evaluate';
import { tokenize } from '../src/lib/tokenizer';

const m = getMatcher();
const any = (n: string) => m.comedo.find(n) ?? m.irritant.find(n) ?? m.pregnancy.find(n);

describe('claves ignorando guiones, espacios, «and» y «&»', () => {
  it('guiones, comas y espacios', () => {
    expect(m.comedo.find('Polysorbate-60')?.inci).toBe('Polysorbate 60');
    expect(m.comedo.find('c12 15 alkyl benzoate')?.inci).toBe('C12-15 Alkyl Benzoate');
    expect(m.comedo.find('Caprylic Capric Triglyceride')?.inci).toBe('Caprylic/Capric Triglyceride');
  });
  it('«and», «(and)» y «&» no cambian la clave', () => {
    const mm = createMatcher({ comedogenic: [{ inci: 'Foo and Bar', aliases: [], grade: 1 }, { inci: 'Baz & Qux', aliases: [], grade: 2 }], irritants: [], pregnancy: [] });
    expect(mm.comedo.find('Foo & Bar')?.inci).toBe('Foo and Bar');
    expect(mm.comedo.find('Foo (and) Bar')?.inci).toBe('Foo and Bar');
    expect(mm.comedo.find('Baz and Qux')?.inci).toBe('Baz & Qux');
    expect(mm.comedo.find('Foo')).toBeUndefined();
  });
});

describe('variantes de etiqueta reales', () => {
  it('agua en todas sus formas', () => {
    for (const n of ['Aqua', 'Water', 'Eau', 'Aqua/Water/Eau', 'Aqua (Water)', 'Water (Aqua)', 'Aqua/Water']) expect(m.comedo.find(n)?.inci, n).toBe('Aqua');
  });
  it('fragancia', () => {
    expect(m.irritant.find('Parfum (Fragrance)')?.inci).toBe('Parfum');
    expect(m.irritant.find('Fragrance')?.inci).toBe('Parfum');
    expect(m.irritant.find('Fragrance/Parfum')?.inci).toBe('Parfum');
  });
  it('números CI con nombre', () => {
    expect(m.comedo.find('CI 77891 (Titanium Dioxide)')?.inci).toBe('Titanium Dioxide');
    expect(m.comedo.find('CI77891')?.inci).toBe('Titanium Dioxide');
    expect(m.comedo.find('Titanium Dioxide (CI 77891)')?.inci).toBe('Titanium Dioxide');
    expect(m.comedo.find('CI 77492')?.inci).toBe('Iron Oxides');
  });
  it('vitaminas', () => {
    expect(m.comedo.find('Tocopherol (Vitamin E)')?.inci).toBe('Tocopherol');
    expect(m.comedo.find('Vitamin E')?.inci).toBe('Tocopherol');
    expect(m.comedo.find('vit. c')?.inci).toBe('Ascorbic Acid');
    expect(m.comedo.find('Vitamin C')?.inci).toBe('Ascorbic Acid');
    expect(m.comedo.find('ascorbic acid')?.inci).toBe('Ascorbic Acid');
  });
  it('porcentajes, asteriscos y dagas', () => {
    expect(m.comedo.find('Aloe Barbadensis Leaf Juice*')?.inci).toBe('Aloe Barbadensis Leaf Juice');
    expect(m.comedo.find('Glycerin 5%')?.inci).toBe('Glycerin');
    expect(m.comedo.find('Glycerin (5%)')?.inci).toBe('Glycerin');
    expect(m.comedo.find('Niacinamide †')?.inci).toBe('Niacinamide');
    expect(variants('Glycerin 5%*')).toContain('glycerin');
  });
  it('prefijo organic/bio', () => {
    expect(m.comedo.find('Organic Aloe Barbadensis Leaf Juice')?.inci).toBe('Aloe Barbadensis Leaf Juice');
  });
  it('en la tubería completa (tokenizer + matcher)', () => {
    const t = tokenize('Aqua (Water), Glycerin 5%, Aloe Barbadensis Leaf Juice*, CI 77891 (Titanium Dioxide), Tocopherol (Vitamin E)');
    const r = evaluateText(t.join(', '));
    expect(r.unrecognized).toBe(0);
  });
});

describe('nombre común entre paréntesis en la entrada de la base', () => {
  it('con y sin paréntesis en cualquier lado', () => {
    expect(m.comedo.find('Cocos Nucifera Oil')?.grade).toBe(4);
    expect(m.comedo.find('Cocos Nucifera (Coconut) Oil')?.grade).toBe(4);
    expect(m.comedo.find('Prunus Amygdalus Dulcis Oil')?.grade).toBe(2);
    expect(m.comedo.find('Prunus Amygdalus Dulcis (Sweet Almond) Oil')?.grade).toBe(2);
    expect(m.comedo.find('Sweet Almond Oil')?.grade).toBe(2);
    expect(m.comedo.find('Helianthus Annuus Seed Oil')?.inci).toBe('Helianthus Annuus Seed Oil');
    expect(m.comedo.find('Simmondsia Chinensis Seed Oil')?.grade).toBe(2);
  });
  it('un INCI de la base con paréntesis se encuentra sin ellos', () => {
    const mm = createMatcher({ comedogenic: [{ inci: 'Genus Species (Common) Oil', aliases: [], grade: 3 }], irritants: [], pregnancy: [] });
    expect(mm.comedo.find('Genus Species Oil')?.grade).toBe(3);
    expect(mm.comedo.find('Genus Species (Other) Oil')?.grade).toBe(3);
  });
});

describe('respaldo botánico género+especie+palabra final', () => {
  const mm = createMatcher({
    comedogenic: [
      { inci: 'Helianthus Annuus (Sunflower) Seed Oil', aliases: [], grade: 2 },
      { inci: 'Prunus Amygdalus Dulcis (Sweet Almond) Oil', aliases: [], grade: 2 },
      { inci: 'Camellia Sinensis Leaf Extract', aliases: [], grade: 0 },
      { inci: 'Rosa Canina Fruit Oil', aliases: [], grade: 1 },
      { inci: 'Rosa Canina Seed Oil Special', aliases: [], grade: 3 },
      { inci: 'Elaeis Guineensis Oil', aliases: [], grade: 4 },
      { inci: 'Elaeis Guineensis Kernel Oil', aliases: [], grade: 4 },
    ],
    irritants: [],
    pregnancy: [],
  });
  it('otra parte de planta de la misma especie y misma palabra final', () => {
    expect(mm.comedo.find('Helianthus Annuus Kernel Oil')?.grade).toBe(2);
    expect(mm.comedo.find('Helianthus Annuus (Sunflower) Oil')?.grade).toBe(2);
    expect(mm.comedo.find('Camellia Sinensis Flower Extract')?.grade).toBe(0);
    expect(mm.comedo.find('Prunus Amygdalus Dulcis Seed Oil')?.grade).toBe(2);
  });
  it('no cruza palabra final distinta, subespecie distinta ni especies distintas', () => {
    expect(mm.comedo.find('Helianthus Annuus Seed Extract')).toBeUndefined();
    expect(mm.comedo.find('Helianthus Annuus Seed Wax')).toBeUndefined();
    expect(mm.comedo.find('Prunus Amygdalus Amara Oil')).toBeUndefined();
    expect(mm.comedo.find('Prunus Amygdalus Oil')).toBeUndefined();
    expect(mm.comedo.find('Helianthus Tuberosus Seed Oil')).toBeUndefined();
    expect(mm.comedo.find('Camellia Sinensis Callus Culture Extract')).toBeUndefined();
    expect(mm.comedo.find('Camellia Sinensis Oil')).toBeUndefined();
  });
  it('si hay dos candidatos no elige ninguno', () => {
    expect(mm.comedo.find('Elaeis Guineensis Fruit Oil')).toBeUndefined();
  });
  it('requiere al menos tres palabras (no actúa sobre nombres cortos)', () => {
    expect(mm.comedo.find('Sunflower Oil')).toBeUndefined();
  });
  it('con la base real: especie conocida con otra parte', () => {
    expect(m.comedo.find('Helianthus Annuus Kernel Oil')?.inci).toBe('Helianthus Annuus Seed Oil');
    expect(any('Prunus Amygdalus Amara Seed Oil')).toBeDefined(); // existe como entrada propia (amarga)
  });
});

describe('prefiere no coincidir a coincidir mal', () => {
  it('desconocidos reales siguen sin datos', () => {
    for (const n of ['Xyzzy Plorbo', 'Foo Bar Oil', 'Lorem Ipsum Extract', 'Glycerin Foo', 'Sunflower', 'Water Foo']) expect(any(n), n).toBeUndefined();
  });
});
