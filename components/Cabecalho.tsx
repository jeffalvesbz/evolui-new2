import React, { useMemo } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import type { Theme } from '../types';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { diasEntre } from '../utils/metasDiarias';
import { diasSeguidos } from '../utils/resumos';
import EditalSelector from './EditalSelector';
import MenuConta from './MenuConta';
import { porExtenso } from './plano/datas';
import { SidebarTrigger } from './shadcn/sidebar';

interface CabecalhoProps {
  theme: Theme;
  toggleTheme: () => void;
  setActiveView: (view: string) => void;
  onAbrirBusca: () => void;
}

const textoDaProva = (prova: string, hoje: string) => {
  const dias = diasEntre(hoje, prova);
  if (dias < 0) return 'a prova já passou';
  if (dias === 0) return 'a prova é hoje';
  const data = porExtenso(prova, prova.slice(0, 4) === hoje.slice(0, 4) || dias < 300 ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy");
  return `prova em ${data}, ${dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}`;
};

const Cabecalho: React.FC<CabecalhoProps> = ({ theme, toggleTheme, setActiveView, onAbrirBusca }) => {
  const editalAtivo = useEditalStore(state => state.editalAtivo);
  const sessoes = useEstudosStore(state => state.sessoes);
  const hoje = getSaoPauloDateISO();
  const prova = (editalAtivo?.data_alvo ?? '').split('T')[0];
  const seguidos = useMemo(() => diasSeguidos(sessoes, hoje), [sessoes, hoje]);

  return (
    <header data-tutorial="header" className="flex shrink-0 items-center gap-2 border-b border-border px-2 py-2.5 sm:px-6 lg:px-10 lg:py-3">
      <SidebarTrigger className="shrink-0 lg:hidden" />
      <EditalSelector className="lg:shrink-0" />
      {prova && <span className="hidden truncate text-muted-foreground md:block">{textoDaProva(prova, hoje)}</span>}
      <div className="ml-auto flex shrink-0 items-center gap-4 pr-2 sm:pr-0">
        {seguidos > 1 && (
          <span className="hidden sm:block"><b>{seguidos} dias</b> <span className="text-muted-foreground">seguidos estudando</span></span>
        )}
        <MenuConta
          theme={theme}
          toggleTheme={toggleTheme}
          setActiveView={setActiveView}
          onAbrirBusca={onAbrirBusca}
        />
      </div>
    </header>
  );
};

export default Cabecalho;
