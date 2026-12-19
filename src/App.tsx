import { useRoute } from './router';
import { Header } from './components/Header';
import { Home } from './pages/Home';
import { Result } from './pages/Result';
import { History } from './pages/History';
import { Guide } from './pages/Guide';

export function App() {
  const route = useRoute();
  return (
    <div class="app">
      <a class="skip" href="#main">Saltar al contenido</a>
      <Header route={route.name} />
      <main id="main" class={'page page-' + route.name} tabIndex={-1}>
        {route.name === 'home' && <Home />}
        {route.name === 'result' && <Result enc={route.enc} productName={route.productName} />}
        {route.name === 'history' && <History />}
        {route.name === 'guide' && <Guide />}
      </main>
    </div>
  );
}
