import { useMemo, useState } from 'preact/hooks';
import { database } from '../lib/matcher';
import { levelOf, parseGrade, type Level } from '../lib/evaluate';
import { LEVEL_LABEL } from '../components/Chips';
import { looseKey, normalize } from '../lib/normalize';

interface Row { inci: string; aliases: string[]; grade?: string; level?: Level; irritant?: string; pregnancy?: { level: 'avoid' | 'caution'; reason: string }; hay: string }
type F = 'all' | 'high' | 'moderate' | 'low' | 'none' | 'irritant' | 'pregnancy';
const PAGE = 60;

function buildRows(): Row[] {
  const map = new Map<string, Row>();
  const get = (inci: string, aliases: string[]) => {
    const k = looseKey(normalize(inci));
    let r = map.get(k);
    if (!r) { r = { inci, aliases: [], hay: '' }; map.set(k, r); }
    for (const a of aliases) if (!r.aliases.includes(a) && normalize(a) !== normalize(inci)) r.aliases.push(a);
    return r;
  };
  for (const c of database.comedogenic) { const r = get(c.inci, c.aliases); r.grade = String(c.grade); r.level = levelOf(parseGrade(c.grade)); }
  for (const i of database.irritants) { get(i.inci, i.aliases).irritant = i.reason; }
  for (const p of database.pregnancy) { get(p.inci, p.aliases).pregnancy = { level: p.level, reason: p.reason }; }
  const rows = [...map.values()];
  for (const r of rows) r.hay = normalize([r.inci, ...r.aliases].join(' '));
  return rows.sort((a, b) => a.inci.localeCompare(b.inci));
}

const SCALE: { g: string; level: Level; text: string }[] = [
  { g: '0', level: 'none', text: 'No obstruye los poros.' },
  { g: '1', level: 'low', text: 'Riesgo muy bajo.' },
  { g: '2', level: 'moderate', text: 'Riesgo moderado; depende de la concentración.' },
  { g: '3', level: 'moderate', text: 'Riesgo moderado-alto.' },
  { g: '4', level: 'high', text: 'Riesgo alto.' },
  { g: '5', level: 'high', text: 'Riesgo muy alto en el modelo clásico.' },
];

const FILTERS: [F, string][] = [['all', 'Todos'], ['high', 'Alto'], ['moderate', 'Moderado'], ['low', 'Bajo'], ['none', 'Sin riesgo'], ['irritant', 'Irritantes'], ['pregnancy', 'Embarazo']];

export function Guide() {
  const rows = useMemo(buildRows, []);
  const [q, setQ] = useState('');
  const [f, setF] = useState<F>('all');
  const [limit, setLimit] = useState(PAGE);
  const nq = normalize(q);
  const filtered = rows.filter((r) => (!nq || r.hay.includes(nq)) && (f === 'all' ? true : f === 'irritant' ? !!r.irritant : f === 'pregnancy' ? !!r.pregnancy : r.level === f));

  return (
    <div class="stack guide">
      <h1>Cómo se interpreta</h1>
      <p class="muted">CosmetoCheck compara cada ingrediente con tablas publicadas de comedogenicidad, y con listas de irritantes habituales y de ingredientes que se evitan en el embarazo.</p>

      <section aria-labelledby="g-scale">
        <h2 id="g-scale">La escala de 0 a 5</h2>
        <ul class="scale">
          {SCALE.map((s) => (
            <li key={s.g}><span class={'chip lv-' + s.level}>{s.g}</span><span>{s.text}</span></li>
          ))}
        </ul>
        <p>Algunas tablas dan rangos (por ejemplo «2-4») porque los estudios no coinciden: en ese caso usamos el valor más alto.</p>
        <ul class="bullets">
          <li><strong>Bajo</strong>: menos de 2. <strong>Moderado</strong>: 2 y 3. <strong>Alto</strong>: 4 o más. El 0 significa sin riesgo conocido.</li>
          <li>Si <strong>alguno de los 5 primeros ingredientes</strong> es moderado o alto, el producto se marca como «potencialmente comedogénico»: van ordenados de más a menos cantidad, así que pesan más.</li>
          <li>En cualquier otro caso, el riesgo global es el del peor ingrediente encontrado.</li>
          <li>Irritantes y embarazo son veredictos aparte; no cambian el resultado de poros.</li>
        </ul>
      </section>

      <section aria-labelledby="g-db">
        <h2 id="g-db">Base de ingredientes</h2>
        <p class="muted">{database.comedogenic.length} ingredientes con grado, {database.irritants.length} irritantes y {database.pregnancy.length} para embarazo. Si un ingrediente sale como «Sin datos», no figura en la base; puedes avisarnos desde la pantalla de resultado.</p>
        <label class="field-label" for="gq">Buscar ingrediente</label>
        <input id="gq" class="text" type="search" autocomplete="off" autocapitalize="off" spellcheck={false} placeholder="Ej. coco, myristate, parfum…" value={q} onInput={(e) => { setQ((e.currentTarget as HTMLInputElement).value); setLimit(PAGE); }} />
        <div class="filters" role="group" aria-label="Filtrar la tabla">
          {FILTERS.map(([k, label]) => <button key={k} type="button" class="filter" aria-pressed={f === k} onClick={() => { setF(k); setLimit(PAGE); }}>{label}</button>)}
        </div>
        <p class="meta" role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}</p>
        <div class="table-wrap">
          <table class="ing-table">
            <caption class="sr">Ingredientes y su clasificación</caption>
            <thead><tr><th scope="col">Ingrediente</th><th scope="col">Clasificación</th></tr></thead>
            <tbody>
              {filtered.slice(0, limit).map((r) => (
                <tr key={r.inci}>
                  <th scope="row">{r.inci}{r.aliases.length > 0 && <small>{r.aliases.slice(0, 3).join(' · ')}</small>}</th>
                  <td>
                    <span class="chips-row">
                      {r.level && <span class={'chip lv-' + r.level}>{LEVEL_LABEL[r.level]} · {r.grade}</span>}
                      {r.irritant && <span class="chip lv-irritant" title={r.irritant}>Irritante</span>}
                      {r.pregnancy && <span class={'chip ' + (r.pregnancy.level === 'avoid' ? 'lv-preg' : 'lv-caution')} title={r.pregnancy.reason}>{r.pregnancy.level === 'avoid' ? 'Evitar embarazo' : 'Precaución embarazo'}</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > limit && <button type="button" class="btn-secondary btn-block" onClick={() => setLimit(limit + PAGE)}>Mostrar más ({filtered.length - limit})</button>}
      </section>

      <section aria-labelledby="g-warn">
        <h2 id="g-warn">Avisos importantes</h2>
        <ul class="bullets">
          <li>Los valores proceden de pruebas antiguas (en conejo y con ingredientes puros). Una fórmula completa puede comportarse distinto.</li>
          <li>La concentración importa: un ingrediente de riesgo al final de la lista suele aportar muy poco.</li>
          <li>Cada piel es distinta. Que algo no figure aquí no garantiza que sea seguro.</li>
          <li>Las listas de irritantes y de embarazo son orientativas. Ante dudas o embarazo, consulta a tu médico o dermatólogo.</li>
          <li>Si el producto se ha reformulado, la lista de la web o de Open Beauty Facts puede estar desactualizada: compárala con la etiqueta.</li>
        </ul>
      </section>

      <section aria-labelledby="g-ref">
        <h2 id="g-ref">Referencias</h2>
        <ul class="refs">
          <li>Fulton JE Jr, Pay SR, Fulton JE III. Comedogenicity of current therapeutic products, cosmetics, and ingredients in the rabbit ear. <em>J Am Acad Dermatol</em> 1984;10:96-105. Y Fulton JE Jr. Comedogenicity and irritancy of commonly used ingredients in skin care products. <em>Cutis</em> 1976.</li>
          <li>Morris WE, Kwan SC. Use of the rabbit ear model in evaluating the comedogenic potential of cosmetic ingredients. <em>J Soc Cosmet Chem</em> 1983;34:215-225.</li>
          <li>Draelos ZD, DiNardo JC. A re-evaluation of the comedogenicity concept. <em>J Am Acad Dermatol</em> 2006;54:507-512.</li>
          <li>Lab Muffin Beauty Science. Does coconut oil clog pores? What is comedogenicity? (2019).</li>
        </ul>
      </section>
    </div>
  );
}
