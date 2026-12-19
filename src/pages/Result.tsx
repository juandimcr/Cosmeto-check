import { useMemo, useState } from 'preact/hooks';
import { go } from '../router';
import { decodeList } from '../lib/codec';
import { evaluateText, type IngredientResult, type Level } from '../lib/evaluate';
import { setDraft } from '../lib/draft';
import { shareLink } from '../lib/share';
import { missingIssueUrl } from '../lib/issue';
import { GradeChip, IrritantChip, PregnancyChip, LEVEL_LABEL } from '../components/Chips';
import { Share, Edit, Plus, Star, Chevron } from '../components/Icons';

type Filter = 'all' | 'comedo' | 'irritant' | 'pregnancy';

const VERDICT: Record<Level, { title: string; icon: string }> = {
  high: { title: 'Potencialmente comedogénico', icon: '!' },
  moderate: { title: 'Riesgo moderado para los poros', icon: '!' },
  low: { title: 'Riesgo bajo para los poros', icon: '✓' },
  none: { title: 'Sin ingredientes comedogénicos conocidos', icon: '✓' },
};

const risky = (it: IngredientResult) => it.comedo && (it.comedo.level === 'moderate' || it.comedo.level === 'high');

export function Result({ enc, productName }: { enc: string; productName: string }) {
  const text = useMemo(() => { try { return decodeList(enc); } catch { return null; } }, [enc]);
  const ev = useMemo(() => (text === null ? null : evaluateText(text)), [text]);
  const [filter, setFilter] = useState<Filter>('all');
  const [status, setStatus] = useState('');

  if (text === null || !ev || ev.items.length === 0) {
    return (
      <div class="stack">
        <h1>No hemos podido leer esta lista</h1>
        <p class="muted">El enlace está incompleto o no contiene ingredientes.</p>
        <a class="btn-primary" href="#/">Nuevo análisis</a>
      </div>
    );
  }

  const { pores, irritation, pregnancy, items } = ev;
  const counts = {
    all: items.length,
    comedo: items.filter((i) => i.comedo && i.comedo.level !== 'none').length,
    irritant: irritation.count,
    pregnancy: pregnancy.avoid + pregnancy.caution,
  };
  const shown = items.filter((i) =>
    filter === 'all' ? true : filter === 'comedo' ? i.comedo && i.comedo.level !== 'none' : filter === 'irritant' ? !!i.irritant : !!i.pregnancy);
  const topRisky = items.filter((i) => i.inFirst5 && risky(i));
  const v = VERDICT[pores.level];

  const sub = pores.potentiallyComedogenic
    ? `Hay ${topRisky.length} ${topRisky.length === 1 ? 'ingrediente' : 'ingredientes'} de riesgo entre los 5 primeros (los más abundantes): ${topRisky.map((i) => i.name).join(', ')}.`
    : pores.count > 0
      ? `Se han encontrado ${pores.count} ${pores.count === 1 ? 'ingrediente comedogénico' : 'ingredientes comedogénicos'}, ninguno entre los 5 primeros.`
      : 'Ningún ingrediente de la lista aparece como comedogénico en nuestra base de datos.';

  async function share() {
    const url = location.href;
    const r = await shareLink('CosmetoCheck', productName ? `Análisis de ${productName}` : 'Análisis de ingredientes', url);
    setStatus(r === 'copied' ? 'Enlace copiado al portapapeles.' : r === 'failed' ? 'No se pudo compartir. Copia la dirección de la barra del navegador.' : r === 'shared' ? 'Compartido.' : '');
  }
  function edit() { setDraft({ text: text ?? '', name: productName }); go('/'); }
  function fresh() { setDraft({ text: '', name: '' }); go('/'); }

  const preg = pregnancy.level === 'avoid' ? { val: 'Evitar', cls: 'lv-preg' } : pregnancy.level === 'caution' ? { val: 'Precaución', cls: 'lv-caution' } : { val: 'Sin avisos', cls: 'lv-none' };
  const irr = irritation.count > 0 ? { val: `${irritation.count} ${irritation.count === 1 ? 'ingrediente' : 'ingredientes'}`, cls: 'lv-irritant' } : { val: 'Sin avisos', cls: 'lv-none' };

  return (
    <div class="result">
      <div class="result-head">
        <p class="eyebrow">Resultado</p>
        <h1>{productName || 'Tu análisis'}</h1>
      </div>

      <section class={'verdict lv-' + pores.level} aria-live="polite" aria-labelledby="verdict-title">
        <span class="verdict-icon" aria-hidden="true">{v.icon}</span>
        <div>
          <h2 id="verdict-title">{v.title}</h2>
          <p>{sub}</p>
        </div>
      </section>

      <div class="summary" role="group" aria-label="Resumen">
        <button type="button" class={'sum-card ' + 'lv-' + pores.level} onClick={() => setFilter('comedo')} aria-label={`Poros: ${LEVEL_LABEL[pores.level]}. Filtrar comedogénicos`}>
          <span class="sum-label">Poros</span><strong>{LEVEL_LABEL[pores.level]}</strong><span class="sum-cap">{pores.count} de {items.length}</span>
        </button>
        <button type="button" class={'sum-card ' + irr.cls} onClick={() => setFilter('irritant')} aria-label={`Irritación: ${irr.val}. Filtrar irritantes`}>
          <span class="sum-label">Irritación</span><strong>{irr.val === 'Sin avisos' ? 'Sin avisos' : irritation.count}</strong><span class="sum-cap">{irritation.count > 0 ? 'posibles irritantes' : 'ninguno detectado'}</span>
        </button>
        <button type="button" class={'sum-card ' + preg.cls} onClick={() => setFilter('pregnancy')} aria-label={`Embarazo: ${preg.val}. Filtrar embarazo`}>
          <span class="sum-label">Embarazo</span><strong>{preg.val}</strong><span class="sum-cap">{counts.pregnancy > 0 ? `${counts.pregnancy} ${counts.pregnancy === 1 ? 'ingrediente' : 'ingredientes'}` : 'ninguno detectado'}</span>
        </button>
      </div>

      <div class="actions">
        <button type="button" class="btn-primary" onClick={share}><Share /> Compartir</button>
        <button type="button" class="btn-secondary" onClick={edit}><Edit /> Editar</button>
        <button type="button" class="btn-secondary" onClick={fresh}><Plus /> Nuevo</button>
      </div>
      <p class="share-status" role="status" aria-live="polite">{status}</p>

      <div class="filters" role="group" aria-label="Filtrar ingredientes">
        {([['all', 'Todos'], ['comedo', 'Comedogénicos'], ['irritant', 'Irritantes'], ['pregnancy', 'Embarazo']] as [Filter, string][]).map(([k, label]) => (
          <button key={k} type="button" class="filter" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} <span>{counts[k]}</span></button>
        ))}
      </div>

      <p class="legend"><Star width={14} height={14} /> Entre los 5 primeros: los ingredientes se ordenan de mayor a menor concentración.</p>

      <ol class="ing-list" aria-live="polite">
        {shown.length === 0 && <li class="empty">Ningún ingrediente en esta categoría.</li>}
        {shown.map((it) => <IngredientRow key={it.index} it={it} />)}
      </ol>

      {ev.unrecognized > 0 && (
        <p class="missing-link"><a href={missingIssueUrl(items.filter((i) => !i.matched).map((i) => i.name))} target="_blank" rel="noopener noreferrer">¿Falta un ingrediente? Avísanos</a></p>
      )}

      <aside class="disclaimer">
        <strong>Orientativo.</strong> La comedogenicidad depende de la concentración, la fórmula completa y cada piel; las escalas son de estudios antiguos. Esto no sustituye el consejo de un dermatólogo o de tu médico. <a href="#/guia">Cómo se interpreta</a>
      </aside>
    </div>
  );
}

function IngredientRow({ it }: { it: IngredientResult }) {
  const expandable = it.matched;
  const head = (
    <>
      <span class="ing-num" aria-hidden="true">{it.index + 1}</span>
      <span class="ing-main">
        <span class="ing-name">{it.name}{it.inFirst5 && <span class="top5" title="Entre los 5 primeros"><Star width={13} height={13} /><span class="sr">Entre los 5 primeros</span></span>}</span>
        <span class="ing-chips">
          {it.comedo && it.comedo.level !== 'none' && <GradeChip level={it.comedo.level} grade={it.comedo.gradeLabel} />}
          {it.comedo && it.comedo.level === 'none' && <span class="chip lv-none">Poros 0</span>}
          {it.irritant && <IrritantChip />}
          {it.pregnancy && <PregnancyChip level={it.pregnancy.level} />}
          {!it.matched && <span class="chip lv-unknown">Sin datos</span>}
        </span>
      </span>
    </>
  );
  if (!expandable) return <li class={'ing unmatched' + (it.inFirst5 ? ' first5' : '')}><div class="ing-row">{head}</div></li>;
  return (
    <li class={'ing' + (it.inFirst5 ? ' first5' : '') + (it.comedo && it.comedo.level !== 'none' ? ' c-' + it.comedo.level : '')}>
      <details>
        <summary class="ing-row">{head}<Chevron class="caret" /></summary>
        <div class="ing-detail">
          {it.comedo && <p><strong>Poros:</strong> {it.comedo.inci}, grado {it.comedo.gradeLabel} de 5 ({LEVEL_LABEL[it.comedo.level].toLowerCase()}){it.inFirst5 && it.comedo.level !== 'none' && it.comedo.level !== 'low' ? '. Está entre los 5 primeros, por eso pesa más.' : '.'}{it.comedo.note ? ' ' + it.comedo.note : ''}</p>}
          {it.irritant && <p><strong>Irritación:</strong> {it.irritant.reason}</p>}
          {it.pregnancy && <p><strong>Embarazo ({it.pregnancy.level === 'avoid' ? 'evitar' : 'precaución'}):</strong> {it.pregnancy.reason}</p>}
        </div>
      </details>
    </li>
  );
}
