import { useMemo, useState } from 'preact/hooks';
import { clearHistory, listHistory, removeHistory, type HistoryEntry } from '../lib/history';
import { encodeList } from '../lib/codec';
import { evaluateText, type Level } from '../lib/evaluate';
import { LEVEL_LABEL } from '../components/Chips';
import { Trash } from '../components/Icons';

const fmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Row({ e, onDelete }: { e: HistoryEntry; onDelete: () => void }) {
  const ev = useMemo(() => evaluateText(e.text), [e.text]);
  const lvl: Level = ev.pores.level;
  const href = `#/r/${encodeList(e.text)}${e.name ? '?n=' + encodeURIComponent(e.name) : ''}`;
  const title = e.name || ev.items.slice(0, 3).map((i) => i.name).join(', ') || 'Sin título';
  return (
    <li class="hist-item">
      <a class="hist-link" href={href}>
        <span class="hist-title">{title}</span>
        <span class="hist-meta">{fmt.format(e.date)} · {ev.items.length} ingredientes</span>
        <span class="chips-row">
          <span class={'chip lv-' + lvl}>Poros: {LEVEL_LABEL[lvl]}</span>
          {ev.irritation.count > 0 && <span class="chip lv-irritant">{ev.irritation.count} irritantes</span>}
          {ev.pregnancy.level !== 'none' && <span class={'chip ' + (ev.pregnancy.level === 'avoid' ? 'lv-preg' : 'lv-caution')}>Embarazo</span>}
        </span>
      </a>
      <button type="button" class="icon-btn" onClick={onDelete} aria-label={`Borrar ${title}`}><Trash /></button>
    </li>
  );
}

export function History() {
  const [list, setList] = useState(listHistory());
  const [confirm, setConfirm] = useState(false);
  return (
    <div class="stack">
      <h1>Historial</h1>
      <p class="muted">Tus últimos 30 análisis. Se guardan solo en este dispositivo.</p>
      {list.length === 0 ? (
        <div class="empty-state"><p>Aún no has analizado nada.</p><a class="btn-primary" href="#/">Analizar ingredientes</a></div>
      ) : (
        <>
          <ul class="hist-list">{list.map((e) => <Row key={e.id} e={e} onDelete={() => setList(removeHistory(e.id))} />)}</ul>
          {!confirm ? (
            <button type="button" class="btn-secondary danger" onClick={() => setConfirm(true)}><Trash /> Borrar todo el historial</button>
          ) : (
            <div class="confirm" role="alert">
              <span>¿Borrar los {list.length} análisis?</span>
              <button type="button" class="btn-secondary danger" onClick={() => { clearHistory(); setList([]); setConfirm(false); }}>Sí, borrar</button>
              <button type="button" class="btn-secondary" onClick={() => setConfirm(false)}>Cancelar</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
