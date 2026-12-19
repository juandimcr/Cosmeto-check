import { useMemo, useRef, useState } from 'preact/hooks';
import { go } from '../router';
import { tokenize } from '../lib/tokenizer';
import { encodeList } from '../lib/codec';
import { addHistory } from '../lib/history';
import { getDraft, setDraft } from '../lib/draft';
import { PhotoPanel } from '../components/PhotoPanel';
import { SearchPanel } from '../components/SearchPanel';
import { Paste, Camera, Search, X } from '../components/Icons';
import type { Product } from '../lib/obf';

type Tab = 'paste' | 'photo' | 'search';
const TABS: { id: Tab; label: string; Icon: typeof Paste }[] = [
  { id: 'paste', label: 'Pegar', Icon: Paste },
  { id: 'photo', label: 'Foto', Icon: Camera },
  { id: 'search', label: 'Buscar', Icon: Search },
];

export function Home() {
  const draft = getDraft();
  const [tab, setTab] = useState<Tab>('paste');
  const [text, setTextState] = useState(draft.text);
  const [name, setNameState] = useState(draft.name);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);

  const setText = (t: string) => { setTextState(t); setDraft({ text: t, name }); };
  const setName = (n: string) => { setNameState(n); setDraft({ text, name: n }); };
  const count = useMemo(() => tokenize(text).length, [text]);

  async function paste() {
    setError('');
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) { setText(t); setNotice(''); } else setNotice('El portapapeles está vacío.');
    } catch {
      setNotice('No se pudo leer el portapapeles. Mantén pulsado en el cuadro y elige «Pegar».');
      area.current?.focus();
    }
  }

  function fromOcr(t: string) {
    setDraft({ text: t, name });
    setTextState(t);
    setTab('paste');
    setNotice('Texto reconocido de la foto. Revísalo y corrige lo que haga falta antes de analizar.');
    setError('');
  }
  function fromProduct(p: Product) {
    const label = [p.brand, p.name].filter(Boolean).join(' · ');
    setDraft({ text: p.ingredients, name: label });
    setTextState(p.ingredients);
    setNameState(label);
    setTab('paste');
    setNotice(`Ingredientes de «${p.name}» cargados desde Open Beauty Facts. Pueden estar incompletos: compáralos con la etiqueta.`);
    setError('');
  }

  function analyze(e: Event) {
    e.preventDefault();
    if (tokenize(text).length === 0) {
      setError('Escribe o pega al menos un ingrediente separado por comas.');
      setTab('paste');
      area.current?.focus();
      return;
    }
    const n = name.trim();
    addHistory(n, text);
    go(`/r/${encodeList(text.trim())}${n ? '?n=' + encodeURIComponent(n) : ''}`);
  }

  function onTabKey(e: KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = TABS[(next + TABS.length) % TABS.length].id;
    setTab(t);
    document.getElementById('tab-' + t)?.focus();
  }

  return (
    <form class="home" onSubmit={analyze} noValidate>
      <div class="intro">
        <h1>¿Qué hay en tu cosmético?</h1>
        <p>Pega la lista de ingredientes y comprueba poros, irritación y embarazo al instante.</p>
      </div>

      <div class="tabs" role="tablist" aria-label="Cómo añadir ingredientes" onKeyDown={onTabKey}>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" id={'tab-' + id} aria-selected={tab === id} aria-controls={'panel-' + id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
            <Icon width={18} height={18} /> {label}
          </button>
        ))}
      </div>

      <section class="panel" id={'panel-' + tab} role="tabpanel" aria-labelledby={'tab-' + tab}>
        {tab === 'paste' && (
          <div class="panel-body paste">
            <div class="field-row">
              <label class="field-label" for="ing">Lista de ingredientes</label>
              <span class="field-actions">
                {text && <button type="button" class="btn-ghost" onClick={() => { setText(''); setNotice(''); area.current?.focus(); }}><X width={16} height={16} /> Borrar</button>}
                <button type="button" class="btn-ghost" onClick={paste}><Paste width={16} height={16} /> Pegar</button>
              </span>
            </div>
            <textarea
              id="ing" ref={area} value={text} onInput={(e) => { setText((e.currentTarget as HTMLTextAreaElement).value); setError(''); }}
              placeholder="Aqua, Glycerin, Cetearyl Alcohol, Parfum…" rows={5}
              inputMode="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck={false}
              aria-describedby="count" aria-invalid={error ? true : undefined}
            />
            <div class="meta" id="count" aria-live="polite">
              {error ? <span class="msg-error">{error}</span> : count > 0 ? <span>{count} {count === 1 ? 'ingrediente detectado' : 'ingredientes detectados'}</span> : <span>Separa los ingredientes con comas.</span>}
            </div>
            {notice && <p class="msg" role="status">{notice}</p>}
            <label class="field-label" for="pname">Nombre del producto <small>(opcional)</small></label>
            <input id="pname" class="text" type="text" value={name} maxLength={80} placeholder="Ej. Crema hidratante" autocomplete="off" onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          </div>
        )}
        {tab === 'photo' && <PhotoPanel onText={fromOcr} />}
        {tab === 'search' && <SearchPanel onPick={fromProduct} />}
      </section>

      <div class="actionbar">
        <button type="submit" class="btn-primary btn-block">Analizar ingredientes</button>
      </div>
    </form>
  );
}
