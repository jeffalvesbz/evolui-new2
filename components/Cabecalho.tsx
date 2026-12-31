import React, { Suspense, useMemo, useState } from 'react';
import { useAuthStore } from '../stores/useAuthStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import type { Theme } from '../types';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import Breadcrumb from './Breadcrumb';
import EditalSelector from './EditalSelector';
import { BellIcon, SearchIcon, TimerIcon } from './icons';
import { Marca } from './Marca';
import ThemeSwitcher from './ThemeSwitcher';
import { useBreadcrumb } from '../contexts/BreadcrumbContext';

const NotificationsPanel = React.lazy(() => import('./NotificationsPanel'));

interface CabecalhoProps {
  theme: Theme;
  toggleTheme: () => void;
  activeView: string;
  setActiveView: (view: string) => void;
  onAbrirBusca: () => void;
}

const Cabecalho: React.FC<CabecalhoProps> = ({ theme, toggleTheme, activeView, setActiveView, onAbrirBusca }) => {
  const user = useAuthStore(state => state.user);
  const editalAtivo = useEditalStore(state => state.editalAtivo);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const sessaoAtual = useEstudosStore(state => state.sessaoAtual);
  const iniciarSessaoLivre = useEstudosStore(state => state.iniciarSessaoInteligente);
  const { breadcrumbs } = useBreadcrumb();
  const [avisosAbertos, setAvisosAbertos] = useState(false);

  const temAviso = useMemo(() => {
    const hoje = getSaoPauloDateISO();
    return !editalAtivo || revisoes.some(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hoje);
  }, [revisoes, editalAtivo]);

  const botaoIcone = 'relative flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';

  return (
    <>
      <header data-tutorial="header" className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-4 lg:px-8">
        <Marca className="lg:hidden" comNome={false} />
        <div className="hidden min-w-0 lg:block">
          {breadcrumbs.length > 0 ? (
            <Breadcrumb activeView={activeView} setActiveView={setActiveView} />
          ) : (
            <button
              type="button"
              onClick={onAbrirBusca}
              className="flex h-10 w-72 items-center gap-2.5 rounded-lg bg-muted px-3 text-[15px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <SearchIcon className="h-5 w-5" />
              Buscar no Eleva
              <kbd className="ml-auto font-sans text-sm">Ctrl K</kbd>
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 lg:ml-auto lg:max-w-60">
          <EditalSelector />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" className={`${botaoIcone} hidden sm:flex lg:hidden`} onClick={onAbrirBusca} aria-label="Buscar no app" title="Buscar (Ctrl+K)">
            <SearchIcon className="h-5 w-5" />
          </button>
          {!sessaoAtual && (
            <button type="button" className={botaoIcone} onClick={iniciarSessaoLivre} aria-label="Iniciar cronômetro livre" title="Iniciar cronômetro livre">
              <TimerIcon className="h-5 w-5" />
            </button>
          )}
          <button type="button" className={botaoIcone} onClick={() => setAvisosAbertos(v => !v)} aria-label={temAviso ? 'Avisos, há novidades' : 'Avisos'}>
            <BellIcon className="h-5 w-5" />
            {temAviso && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-card bg-destructive" />}
          </button>
          <ThemeSwitcher theme={theme} toggleTheme={toggleTheme} />
          {user && (
            <button
              type="button"
              onClick={() => setActiveView('configuracoes')}
              aria-label="Minha conta"
              className="ml-1 hidden h-9 w-9 items-center justify-center rounded-full bg-mata font-semibold text-mata-foreground sm:flex"
            >
              {user.name.charAt(0).toUpperCase()}
            </button>
          )}
        </div>
      </header>
      <Suspense fallback={null}>
        <NotificationsPanel isOpen={avisosAbertos} onClose={() => setAvisosAbertos(false)} setActiveView={setActiveView} />
      </Suspense>
    </>
  );
};

export default Cabecalho;
