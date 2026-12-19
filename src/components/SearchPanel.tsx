import { useEffect, useRef, useState } from 'preact/hooks';
import { searchProducts, type Product } from '../lib/obf';
import { Search } from './Icons';

interface Props { onPick: (p: Product) => void }
type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error' } | { kind: 'empty' } | { kind: 'ok'; items: Product[] };

export function SearchPanel({ onPick }: Props) {
  const [term, setTerm] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [note, setNote] = useState('');
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    ctl.current?.abort();
    const q = term.trim();
    if (q.length < 3) { setState({ kind: 'idle' }); return; }
    setState({ kind: 'loading' });
    const c = new AbortController();
    ctl.current = c;
    const t = setTimeout(async () => {
      try {
        const items = await searchProducts(q, c.signal);
        if (!c.signal.aborted) setState(items.length ? { kind: 'ok', items } : { kind: 'empty' });
      } catch {
        if (!c.signal.aborted) setState({ kind: 'error' });
      }
    }, 450);
    return () => { clearTimeout(t); c.abort(); };
  }, [term]);

  function pick(p: Product) {
    if (!p.ingredients) { setNote(`«${p.name}» no tiene ingredientes en Open Beauty Facts. Prueba con otro o pega la lista a mano.`); return; }
    setNote('');
    onPick(p);
  }

  return (
    <div class="panel-body search">
      <label class="field-label" for="q">Nombre, marca o código de barras</label>
      <div class="searchbox">
        <Search />
        <input id="q" type="search" inputMode="search" autocomplete="off" autocapitalize="off" spellcheck={false} placeholder="Ej. crema hidratante, marca, 841…" value={term} onInput={(e) => setTerm((e.currentTarget as HTMLInputElement).value)} />
      </div>
      <div class="results" aria-live="polite">
        {state.kind === 'idle' && <p class="fineprint">Busca en Open Beauty Facts, una base de datos abierta y colaborativa. Escribe al menos 3 letras.</p>}
        {state.kind === 'loading' && <p class="msg">Buscando…</p>}
        {state.kind === 'error' && <p class="msg msg-error">No se pudo conectar con Open Beauty Facts. Revisa tu conexión o pega la lista de ingredientes.</p>}
        {state.kind === 'empty' && <p class="msg">Sin resultados. Prueba con otra palabra, la marca o el código de barras; o pega la lista a mano.</p>}
        {note && <p class="msg msg-error">{note}</p>}
        {state.kind === 'ok' && (
          <ul class="product-list">
            {state.items.map((p, i) => (
              <li key={p.code + i}>
                <button type="button" class="product" onClick={() => pick(p)}>
                  {p.image ? <img src={p.image} alt="" width={48} height={48} loading="lazy" /> : <span class="product-img" aria-hidden="true" />}
                  <span class="product-text">
                    <strong>{p.name}</strong>
                    <span>{p.brand || 'Sin marca'}{p.ingredients ? '' : ' · sin ingredientes'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
