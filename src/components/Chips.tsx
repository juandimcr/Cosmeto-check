import type { Level } from '../lib/evaluate';

export const LEVEL_LABEL: Record<Level, string> = { none: 'Sin riesgo', low: 'Bajo', moderate: 'Moderado', high: 'Alto' };

export function GradeChip({ level, grade }: { level: Level; grade: string }) {
  return <span class={'chip lv-' + level}>{LEVEL_LABEL[level]} · {grade}</span>;
}
export const IrritantChip = () => <span class="chip lv-irritant">Irritante</span>;
export const PregnancyChip = ({ level }: { level: 'avoid' | 'caution' }) => (
  <span class={'chip ' + (level === 'avoid' ? 'lv-preg' : 'lv-caution')}>{level === 'avoid' ? 'Evitar embarazo' : 'Precaución embarazo'}</span>
);
