// Borrador de la pantalla de inicio (texto y nombre) que sobrevive a la navegación.
export interface Draft { text: string; name: string }
const KEY = 'cosmetocheck:draft';
let mem: Draft | null = null;

export function getDraft(): Draft {
  if (mem) return mem;
  try { mem = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { mem = null; }
  return (mem ??= { text: '', name: '' });
}
export function setDraft(d: Draft) {
  mem = d;
  try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* noop */ }
}
