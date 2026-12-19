const ISSUES_URL = 'https://github.com/juandimcr/Cosmeto-check/issues/new';

/** Enlace a un issue con los ingredientes sin datos del análisis (corto: máx. 25 nombres). */
export function missingIssueUrl(names: string[]): string {
  const shown = names.slice(0, 25);
  const body = `Ingredientes que no se reconocen en CosmetoCheck:\n\n${shown.map((n) => '- ' + n).join('\n')}${names.length > shown.length ? `\n- … y ${names.length - shown.length} más` : ''}\n\n(Opcional: producto y grado de comedogenicidad que conoces, con la fuente.)`;
  return `${ISSUES_URL}?title=${encodeURIComponent('Falta un ingrediente')}&body=${encodeURIComponent(body)}`;
}
