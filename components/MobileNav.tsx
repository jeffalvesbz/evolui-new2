import React from 'react';
import { CalendarClockIcon, ClipboardListIcon, LayersIcon, LayoutGridIcon, MenuIcon, type IconProps } from './icons';

const ITENS: { id: string; label: string; icon: React.FC<IconProps> }[] = [
  { id: 'dashboard', label: 'Hoje', icon: LayoutGridIcon },
  { id: 'planejamento', label: 'Trilha', icon: ClipboardListIcon },
  { id: 'flashcards', label: 'Flashcards', icon: LayersIcon },
  { id: 'revisoes', label: 'Revisões', icon: CalendarClockIcon },
];

/** Barra inferior do celular: os quatro destinos do dia a dia e o menu completo. */
const MobileNav: React.FC<{ activeView: string; setActiveView: (view: string) => void; onOpenMenu: () => void }> = ({
  activeView, setActiveView, onOpenMenu,
}) => {
  const classe = 'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs';
  return (
    <nav aria-label="Atalhos" className="flex h-16 shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      {ITENS.map(({ id, label, icon: Icone }) => {
        const ativo = activeView === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveView(id)}
            aria-current={ativo ? 'page' : undefined}
            className={`${classe} ${ativo ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
          >
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${ativo ? 'bg-primary/15 text-primary' : ''}`}>
              <Icone className="h-5 w-5" weight={ativo ? 'fill' : 'regular'} />
            </span>
            {label}
          </button>
        );
      })}
      <button type="button" onClick={onOpenMenu} className={`${classe} text-muted-foreground`}>
        <span className="flex h-7 w-12 items-center justify-center"><MenuIcon className="h-5 w-5" /></span>
        Menu
      </button>
    </nav>
  );
};

export default MobileNav;
