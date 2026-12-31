import React, { Suspense, useMemo, useState } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import type { Theme } from '../types';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import EditalSelector from './EditalSelector';
import { Marca } from './Marca';
import MenuConta from './MenuConta';
import { SECOES, secaoDaTela } from './navegacao';

const NotificationsPanel = React.lazy(() => import('./NotificationsPanel'));

interface CabecalhoProps {
  theme: Theme;
  toggleTheme: () => void;
  activeView: string;
  setActiveView: (view: string) => void;
  onAbrirBusca: () => void;
}

const Cabecalho: React.FC<CabecalhoProps> = ({ theme, toggleTheme, activeView, setActiveView, onAbrirBusca }) => {
  const editalAtivo = useEditalStore(state => state.editalAtivo);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const [avisosAbertos, setAvisosAbertos] = useState(false);
  const secao = secaoDaTela(activeView);

  const temAviso = useMemo(() => {
    const hoje = getSaoPauloDateISO();
    return !!editalAtivo && revisoes.some(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hoje);
  }, [revisoes, editalAtivo]);

  return (
    <>
      <header data-tutorial="header" className="flex items-center justify-between gap-4 py-4 lg:gap-10 lg:py-5">
        <button type="button" onClick={() => setActiveView('dashboard')} aria-label="Eleva, ir para Hoje">
          <Marca />
        </button>
        <nav aria-label="Principal" data-tutorial="sidebar" className="hidden gap-7 text-lg lg:flex">
          {SECOES.map(s => (
            <button
              key={s.label}
              type="button"
              onClick={() => setActiveView(s.telas[0].id)}
              aria-current={s === secao ? 'page' : undefined}
              className={`min-h-11 border-b-[3px] px-1 transition-colors ${
                s === secao ? 'border-primary font-bold text-foreground' : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 items-center gap-3">
          <EditalSelector />
          <MenuConta
            theme={theme}
            toggleTheme={toggleTheme}
            setActiveView={setActiveView}
            onAbrirBusca={onAbrirBusca}
            onAbrirAvisos={() => setAvisosAbertos(true)}
            temAviso={temAviso}
          />
        </div>
      </header>

      {secao && !secao.semAbas && secao.telas.length > 1 && (
        <nav aria-label={secao.label} className="-mx-5 mb-8 flex gap-6 overflow-x-auto border-b border-border px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {secao.telas.map(tela => (
            <button
              key={tela.id}
              type="button"
              onClick={() => setActiveView(tela.id)}
              aria-current={tela.id === activeView ? 'page' : undefined}
              className={`min-h-12 shrink-0 border-b-2 text-base transition-colors focus-visible:outline-offset-[-3px] ${
                tela.id === activeView ? 'border-foreground font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tela.label}
            </button>
          ))}
        </nav>
      )}

      {(!secao || secao.semAbas) && <div className="h-6" />}

      <Suspense fallback={null}>
        <NotificationsPanel isOpen={avisosAbertos} onClose={() => setAvisosAbertos(false)} setActiveView={setActiveView} />
      </Suspense>
    </>
  );
};

export default Cabecalho;
