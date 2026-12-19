import { describe, it, expect } from 'vitest';
import { missingIssueUrl } from '../src/lib/issue';

describe('enlace «¿Falta un ingrediente?»', () => {
  it('apunta a nuevo issue con título y cuerpo codificados', () => {
    const u = new URL(missingIssueUrl(['Foo & Bar', 'Baz']));
    expect(u.origin + u.pathname).toBe('https://github.com/juandimcr/Cosmeto-check/issues/new');
    expect(u.searchParams.get('title')).toBe('Falta un ingrediente');
    const body = u.searchParams.get('body')!;
    expect(body).toContain('- Foo & Bar');
    expect(body).toContain('- Baz');
  });
  it('se mantiene corto con listas largas', () => {
    const names = Array.from({ length: 100 }, (_, i) => 'Ingrediente ' + i);
    const u = missingIssueUrl(names);
    expect(decodeURIComponent(u)).toContain('y 75 más');
    expect(u.length).toBeLessThan(1500);
  });
});
