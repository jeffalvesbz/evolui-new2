import React from 'react';
import { SECOES, secaoDaTela } from './navegacao';

/** Barra inferior do celular, com as mesmas quatro seções do topo. */
const MobileNav: React.FC<{ activeView: string; setActiveView: (view: string) => void }> = ({ activeView, setActiveView }) => {
  const atual = secaoDaTela(activeView);
  return (
    <nav aria-label="Principal" className="grid shrink-0 grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      {SECOES.map(secao => (
        <button
          key={secao.label}
          type="button"
          onClick={() => setActiveView(secao.telas[0].id)}
          aria-current={secao === atual ? 'page' : undefined}
          className={`h-[68px] border-t-[3px] text-base ${
            secao === atual ? 'border-primary font-bold text-foreground' : 'border-transparent text-muted-foreground'
          }`}
        >
          {secao.label}
        </button>
      ))}
    </nav>
  );
};

export default MobileNav;
