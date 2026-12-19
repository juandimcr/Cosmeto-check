import { useRef, useState } from 'preact/hooks';
import { Camera } from './Icons';

interface Props { onText: (text: string) => void }

export function PhotoPanel({ onText }: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function onFile(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    setProgress(0);
    try {
      const { recognizeImage } = await import('../lib/ocr');
      const text = await recognizeImage(file, (i) => { setStatus(i.status); setProgress(i.progress); });
      if (!text.trim()) setError('No se ha podido leer texto en la imagen. Prueba con más luz y la lista de ingredientes bien enfocada.');
      else onText(text);
    } catch (err) {
      console.error(err);
      setError('No se pudo leer la foto. Comprueba la conexión la primera vez (se descargan los datos de idioma) o pega el texto a mano.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="panel-body photo">
      <label class={'drop' + (busy ? ' is-busy' : '')}>
        <input ref={input} type="file" accept="image/*" capture="environment" onChange={onFile} disabled={busy} class="sr-input" />
        <span class="drop-icon"><Camera width={30} height={30} /></span>
        <span class="drop-title">{busy ? 'Leyendo la etiqueta…' : 'Hacer foto o elegir imagen'}</span>
        <span class="drop-hint">Enfoca solo la lista de ingredientes, con buena luz y sin reflejos.</span>
      </label>
      <div class="progress" aria-live="polite" role="status">
        {busy && (
          <>
            <progress max={1} value={progress} aria-label="Progreso del reconocimiento" />
            <span>{status} · {Math.round(progress * 100)}%</span>
          </>
        )}
        {error && <p class="msg msg-error">{error}</p>}
      </div>
      <p class="fineprint">La foto no sale de tu dispositivo. La primera vez se descargan unos 5 MB de datos de idioma; después funciona sin conexión.</p>
    </div>
  );
}
