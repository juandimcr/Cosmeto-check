import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'home' }
  | { name: 'result'; enc: string; productName: string }
  | { name: 'history' }
  | { name: 'guide' };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'r' && parts[1]) {
    const n = new URLSearchParams(query).get('n') ?? '';
    return { name: 'result', enc: parts[1], productName: n };
  }
  if (parts[0] === 'historial') return { name: 'history' };
  if (parts[0] === 'guia') return { name: 'guide' };
  return { name: 'home' };
}

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => { setHash(location.hash); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parseHash(hash);
}

export const go = (hash: string) => { location.hash = hash; };
