const KEY = 'cosmetocheck:history:v1';
const MAX = 30;

export interface HistoryEntry { id: string; name: string; text: string; date: number }

function read(): HistoryEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((e) => e && typeof e.text === 'string') : [];
  } catch { return []; }
}
function write(list: HistoryEntry[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* almacenamiento lleno o bloqueado */ }
}

export const listHistory = (): HistoryEntry[] => read();

export function addHistory(name: string, text: string): HistoryEntry[] {
  const trimmed = text.trim();
  const prev = read().filter((e) => !(e.text.trim() === trimmed && e.name === name));
  const entry: HistoryEntry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, text: trimmed, date: Date.now() };
  const next = [entry, ...prev].slice(0, MAX);
  write(next);
  return next;
}

export function removeHistory(id: string): HistoryEntry[] {
  const next = read().filter((e) => e.id !== id);
  write(next);
  return next;
}

export function clearHistory(): void {
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
}
