import { describe, it, expect } from 'vitest';
import { tokenize, detectSeparator, stripOptionalSections } from '../src/lib/tokenizer';
import { decodeEntities, normalize } from '../src/lib/normalize';

describe('tokenizer', () => {
  it('separa por comas', () => {
    expect(tokenize('Aqua, Glycerin, Parfum')).toEqual(['Aqua', 'Glycerin', 'Parfum']);
  });
  it('detecta el separador más frecuente', () => {
    expect(detectSeparator('a, b, c; d')).toBe(',');
    expect(detectSeparator('a • b • c • d, e')).toBe('•');
    expect(detectSeparator('a · b · c')).toBe('·');
    expect(detectSeparator('a; b; c; d, e')).toBe(';');
    expect(detectSeparator('a | b | c')).toBe('|');
    expect(detectSeparator('sin separadores')).toBeNull();
    expect(tokenize('Aqua • Glycerin • Parfum • Panthenol')).toEqual(['Aqua', 'Glycerin', 'Parfum', 'Panthenol']);
    expect(tokenize('Aqua; Glycerin; Parfum')).toEqual(['Aqua', 'Glycerin', 'Parfum']);
  });
  it('una coma seguida de dígito no separa', () => {
    expect(tokenize('Aqua, 1,2-Hexanediol, Glycerin')).toEqual(['Aqua', '1,2-Hexanediol', 'Glycerin']);
    expect(detectSeparator('1,2-a 1,2-b')).toBeNull();
  });
  it('recorta puntuación y descarta tokens cortos', () => {
    expect(tokenize('.Aqua., *Glycerin*, -, a, Parfum.')).toEqual(['Aqua', 'Glycerin', 'Parfum']);
  });
  it('no parte dentro de paréntesis', () => {
    expect(tokenize('Aqua (Water, Eau), Glycerin')).toEqual(['Aqua (Water, Eau)', 'Glycerin']);
  });
  it('tolera paréntesis sin cerrar', () => {
    expect(tokenize('Aqua (Water, Glycerin, Parfum')).toHaveLength(3);
  });
  it('empieza en «Ingredientes:» y quita porcentajes', () => {
    expect(tokenize('Modo de empleo: aplicar. Ingredientes: Aqua 70%, Glycerin')).toEqual(['Aqua', 'Glycerin']);
    expect(tokenize('INCI: Aqua, Glycerin')).toEqual(['Aqua', 'Glycerin']);
  });
  it('elimina «may contain / puede contener / +/-»', () => {
    expect(tokenize('Aqua, Glycerin, +/- CI 77891, CI 77491')).toEqual(['Aqua', 'Glycerin']);
    expect(tokenize('Aqua, Glycerin [May contain: CI 77891, CI 77491], Parfum')).toEqual(['Aqua', 'Glycerin', 'Parfum']);
    expect(tokenize('Aqua, Glycerin. Puede contener: Mica, CI 77491')).toEqual(['Aqua', 'Glycerin']);
    expect(stripOptionalSections('a, b (+/- c, d), e')).toBe('a, b , e');
  });
  it('decodifica entidades HTML', () => {
    expect(decodeEntities('A &amp; B &#39;c&#39; &eacute;')).toBe("A & B 'c' &eacute;");
    expect(tokenize('Aqua, Butylene Glycol, Tocopheryl&nbsp;Acetate')[2]).toBe('Tocopheryl Acetate');
  });
  it('sin separador usa saltos de línea', () => {
    expect(tokenize('Aqua\nGlycerin\nParfum')).toEqual(['Aqua', 'Glycerin', 'Parfum']);
  });
  it('normaliza acentos y mayúsculas', () => {
    expect(normalize('  ÁCIDO  Hialurónico ')).toBe('acido hialuronico');
  });
  it('texto vacío', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize('  ,, ; ')).toEqual([]);
  });
});
