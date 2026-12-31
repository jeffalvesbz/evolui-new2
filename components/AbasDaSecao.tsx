import React, { useEffect, useRef } from 'react';
import { useSecoes } from '../hooks/useSecoes';
import { cn } from '../lib/utils';
import { abaDaTela } from './navegacao';

/** As telas da seção aberta, no topo da página. */
const AbasDaSecao: React.FC<{ activeView: string; setActiveView: (view: string) => void }> = ({ activeView: tela, setActiveView }) => {
  const activeView = abaDaTela(tela);
  const { secoes, contadores } = useSecoes();
  const secao = secoes.find(s => s.abas.some(a => a.id === activeView));
  const lista = useRef<HTMLUListElement>(null);

  // No celular a aba aberta pode estar fora da tela
  useEffect(() => {
    const ul = lista.current;
    const aba = ul?.querySelector<HTMLElement>('[aria-current]');
    if (ul && aba) ul.scrollLeft = aba.offsetLeft - (ul.clientWidth - aba.offsetWidth) / 2;
  }, [activeView]);

  if (!secao || secao.abas.length < 2) return null;
  return (
    <nav aria-label={`Telas de ${secao.label}`} className="mb-7 border-b border-border">
      <ul ref={lista} className="relative -mb-px flex gap-6 overflow-x-auto [scrollbar-width:none] sm:gap-8 [&::-webkit-scrollbar]:hidden">
        {secao.abas.map(({ id, label }) => {
          const aberta = id === activeView;
          return (
            <li key={id} className="shrink-0">
              <button type="button" aria-current={aberta ? 'page' : undefined} onClick={() => setActiveView(id)}
                className={cn('flex min-h-12 items-center gap-2 whitespace-nowrap border-b-[3px] text-[17px] font-semibold transition-colors focus-visible:outline-offset-[-3px]',
                  aberta ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                {label}
                {contadores[id] > 0 && <span className="text-sm font-bold tabular-nums text-revisao">{contadores[id]}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default AbasDaSecao;
