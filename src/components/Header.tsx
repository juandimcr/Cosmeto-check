import { Clock, Book, Leaf } from './Icons';

export function Header({ route }: { route: string }) {
  return (
    <header class="topbar">
      <a class="brand" href="#/" aria-label="CosmetoCheck, ir al inicio">
        <span class="brand-mark"><Leaf width={18} height={18} /></span>
        <span class="brand-name">Cosmeto<b>Check</b></span>
      </a>
      <nav aria-label="Principal" class="topnav">
        <a href="#/historial" aria-current={route === 'history' ? 'page' : undefined}><Clock /><span>Historial</span></a>
        <a href="#/guia" aria-current={route === 'guide' ? 'page' : undefined}><Book /><span>Guía</span></a>
      </nav>
    </header>
  );
}
