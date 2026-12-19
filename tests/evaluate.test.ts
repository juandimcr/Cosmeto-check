import { describe, it, expect } from 'vitest';
import { evaluateText, evaluateTokens, levelOf, parseGrade } from '../src/lib/evaluate';
import { encodeList, decodeList } from '../src/lib/codec';
import { cleanOcrText } from '../src/lib/ocrText';
import { toProduct, isBarcode, searchProducts } from '../src/lib/obf';
import { vi } from 'vitest';
import db from '../src/data/ingredients.json';

describe('grados', () => {
  it('rangos usan el valor alto', () => {
    expect(parseGrade('2-4')).toBe(4);
    expect(parseGrade('0-2')).toBe(2);
    expect(parseGrade(3)).toBe(3);
  });
  it('niveles', () => {
    expect(levelOf(0)).toBe('none');
    expect(levelOf(1)).toBe('low');
    expect(levelOf(1.9)).toBe('low');
    expect(levelOf(2)).toBe('moderate');
    expect(levelOf(3)).toBe('moderate');
    expect(levelOf(4)).toBe('high');
    expect(levelOf(5)).toBe('high');
  });
});

describe('evaluación', () => {
  it('regla de los 5 primeros: moderado/alto → potencialmente comedogénico', () => {
    const r = evaluateText('Aqua, Glycerin, Cetearyl Alcohol, Dimethicone, Panthenol, Allantoin');
    expect(r.pores.potentiallyComedogenic).toBe(true);
    expect(r.pores.level).toBe('high');
    expect(r.items[2].inFirst5).toBe(true);
  });
  it('fuera de los 5 primeros: peor nivel encontrado', () => {
    const r = evaluateText('Aqua, Glycerin, Panthenol, Allantoin, Niacinamide, Cetearyl Alcohol');
    expect(r.pores.potentiallyComedogenic).toBe(false);
    expect(r.pores.level).toBe('moderate');
    const r2 = evaluateText('Aqua, Glycerin, Panthenol, Allantoin, Niacinamide, Isopropyl Myristate');
    expect(r2.pores.level).toBe('high');
    expect(r2.items[5].inFirst5).toBe(false);
  });
  it('un grado bajo en los 5 primeros no activa la regla', () => {
    const r = evaluateText('Aqua, Squalane, Dimethicone');
    expect(r.pores.potentiallyComedogenic).toBe(false);
    expect(r.pores.level).toBe('low');
  });
  it('sin coincidencias → ninguno', () => {
    const r = evaluateText('Aqua, Glycerin, Panthenol, Xyzzy Plorbo');
    expect(r.pores.level).toBe('none');
    expect(r.pores.count).toBe(0);
    expect(r.items.find((i) => i.name === 'Aqua')?.comedo?.level).toBe('none');
    expect(r.items.find((i) => i.name === 'Xyzzy Plorbo')?.matched).toBe(false);
    expect(r.unrecognized).toBe(1);
  });
  it('rangos: oleic acid 2-4 cuenta como alto', () => {
    const r = evaluateText('Aqua, Glycerin, Panthenol, Allantoin, Niacinamide, Oleic Acid');
    expect(r.items[5].comedo?.grade).toBe(4);
    expect(r.pores.level).toBe('high');
  });
  it('irritantes y embarazo son veredictos aparte', () => {
    const r = evaluateText('Aqua, Glycerin, Parfum (Fragrance), Limonene, Retinyl Palmitate, Salicylic Acid');
    expect(r.irritation.count).toBeGreaterThanOrEqual(3);
    expect(r.pregnancy.level).toBe('avoid');
    expect(r.pregnancy.avoid).toBe(1);
    expect(r.pregnancy.caution).toBe(1);
  });
  it('solo precaución en embarazo', () => {
    expect(evaluateText('Aqua, Methylparaben').pregnancy.level).toBe('caution');
    expect(evaluateText('Aqua, Glycerin').pregnancy.level).toBe('none');
  });
  it('1,2-hexanediol se mantiene como un solo ingrediente', () => {
    const r = evaluateText('Aqua, 1,2-Hexanediol, Glycerin');
    expect(r.items.map((i) => i.name)).toEqual(['Aqua', '1,2-Hexanediol', 'Glycerin']);
  });
  it('acentos', () => {
    const r = evaluateTokens(['Aceite de Coco', 'Ácido Láurico']);
    expect(r.items.every((i) => i.comedo?.level === 'high')).toBe(true);
  });
});

describe('base de datos', () => {
  it('tamaño y forma', () => {
    expect(db.comedogenic.length).toBeGreaterThanOrEqual(150);
    expect(db.irritants.length).toBeGreaterThan(20);
    expect(db.pregnancy.length).toBeGreaterThan(20);
    expect(db.source).toBeTruthy();
    for (const e of db.pregnancy) expect(['avoid', 'caution']).toContain(e.level);
  });
});

describe('codec', () => {
  const samples = [
    '',
    'Aqua',
    'Aqua, Glycerin, Cetearyl Alcohol, Parfum (Fragrance), 1,2-Hexanediol, Ácido Hialurónico — ñandú ✓',
    ('Aqua, Glycerin, Isopropyl Myristate, Cocos Nucifera Oil, Butyrospermum Parkii Butter, ').repeat(60),
    Array.from({ length: 4000 }, (_, i) => String.fromCharCode(32 + ((i * 7919) % 90))).join(''),
  ];
  for (const s of samples) {
    it('ida y vuelta (' + s.length + ' car.)', () => {
      const enc = encodeList(s);
      expect(enc).toMatch(/^[A-Za-z0-9_\-.]*$/);
      expect(decodeList(enc)).toBe(s);
    });
  }
  it('comprime el texto repetitivo', () => {
    const s = samples[3];
    expect(encodeList(s).length).toBeLessThan(s.length / 2);
  });
});

describe('ocr', () => {
  it('junta guiones de fin de línea, colapsa saltos y parte de Ingredientes:', () => {
    const raw = 'Modo de uso...\nIngredients: Aqua, Glyc-\nerin, Cetearyl\nAlcohol,\nParfum';
    expect(cleanOcrText(raw)).toBe('Aqua, Glycerin, Cetearyl Alcohol, Parfum');
    expect(cleanOcrText('INGREDIENTES: A, B')).toBe('A, B');
  });
});

describe('open beauty facts (fetch simulado)', () => {
  it('elige ingredientes en español primero', () => {
    const p = toProduct({ code: '1', product_name: ' Crema ', brands: 'Marca, Otra', ingredients_text: 'en', ingredients_text_es: 'es' });
    expect(p).toMatchObject({ name: 'Crema', brand: 'Marca', ingredients: 'es' });
  });
  it('detecta códigos de barras', () => {
    expect(isBarcode('8410000123456')).toBe(true);
    expect(isBarcode('crema')).toBe(false);
  });
  it('búsqueda por texto y por código', async () => {
    const f = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (url.includes('/api/v2/product/') ? { status: 1, product: { product_name: 'X', ingredients_text: 'Aqua' } } : { products: [{ code: '1', product_name: 'A' }] }),
    }));
    vi.stubGlobal('fetch', f);
    expect(await searchProducts('crema')).toHaveLength(1);
    expect(f.mock.calls[0][0]).toContain('search_terms=crema');
    const byCode = await searchProducts('8410000123456');
    expect(byCode[0].ingredients).toBe('Aqua');
    expect(f.mock.calls[1][0]).toContain('/api/v2/product/8410000123456.json');
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500 }));
    await expect(searchProducts('x y')).rejects.toThrow();
    vi.unstubAllGlobals();
  });
});
