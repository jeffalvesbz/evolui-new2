import React, { useEffect } from 'react';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useAuthStore } from '../stores/useAuthStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { CrownIcon, LockIcon, LogOutIcon, MenuIcon, MessageCircleIcon, SettingsIcon, XIcon, type IconProps } from './icons';
import { Marca } from './Marca';
import { GRUPO_ADMIN, GRUPOS_NAVEGACAO } from './navegacao';

interface SidebarProps {
  activeView: string;
  setActiveView: (view: string) => void;
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const ItemMenu: React.FC<{
  icon: React.FC<IconProps>;
  label: string;
  ativo?: boolean;
  bloqueado?: boolean;
  recolhido: boolean;
  onClick: () => void;
}> = ({ icon: Icone, label, ativo, bloqueado, recolhido, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={ativo ? 'page' : undefined}
    aria-label={recolhido ? label : undefined}
    title={recolhido ? label : undefined}
    className={`flex h-10 w-full items-center gap-3 rounded-lg text-[15px] transition-colors ${recolhido ? 'justify-center' : 'px-3'} ${
      ativo
        ? 'bg-mata-foreground/15 font-semibold text-mata-foreground'
        : 'text-mata-foreground/80 hover:bg-mata-foreground/10 hover:text-mata-foreground'
    }`}
  >
    <Icone className="h-5 w-5 shrink-0" weight={ativo ? 'fill' : 'regular'} />
    {!recolhido && <span className="flex-1 truncate text-left">{label}</span>}
    {!recolhido && bloqueado && <LockIcon className="h-4 w-4 shrink-0 opacity-60" />}
  </button>
);

const Sidebar: React.FC<SidebarProps> = ({ activeView, setActiveView, isOpen, onClose, isCollapsed, onToggleCollapse }) => {
  const { user, logout } = useAuthStore();
  const { canAccessPlanning, canAccessOCR, planType } = useSubscriptionStore();
  const isAdmin = useIsAdmin();
  const grupos = isAdmin ? [...GRUPOS_NAVEGACAO, GRUPO_ADMIN] : GRUPOS_NAVEGACAO;
  const bloqueados: Record<string, boolean> = { planejamento: !canAccessPlanning(), corretor: !canAccessOCR() };

  useEffect(() => {
    if (!isOpen) return;
    const fecharComEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', fecharComEsc);
    return () => document.removeEventListener('keydown', fecharComEsc);
  }, [isOpen, onClose]);

  const ir = (view: string) => {
    setActiveView(view);
    onClose();
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        data-tutorial="sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col bg-mata text-mata-foreground transition-[transform,width] duration-200 lg:visible lg:static lg:z-auto lg:translate-x-0 ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        } ${isOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}
      >
        <div className={`flex h-16 shrink-0 items-center ${isCollapsed ? 'justify-center' : 'justify-between pl-5 pr-3'}`}>
          {!isCollapsed && <Marca />}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-mata-foreground/70 transition-colors hover:bg-mata-foreground/10 hover:text-mata-foreground lg:flex"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-mata-foreground/80 lg:hidden"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Principal" className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
          {grupos.map(grupo => (
            <div key={grupo.titulo ?? 'inicio'} className="space-y-0.5">
              {grupo.titulo &&
                (isCollapsed ? (
                  <div className="mx-2 mb-2 border-t border-mata-foreground/15" />
                ) : (
                  <p className="px-3 pb-1 text-[13px] text-mata-foreground/60">{grupo.titulo}</p>
                ))}
              {grupo.itens.map(item => (
                <ItemMenu
                  key={item.id}
                  icon={item.icon}
                  label={item.label}
                  ativo={activeView === item.id}
                  bloqueado={bloqueados[item.id]}
                  recolhido={isCollapsed}
                  onClick={() => ir(item.id)}
                />
              ))}
            </div>
          ))}
        </nav>

        {user && (
          <div className="shrink-0 space-y-0.5 border-t border-mata-foreground/15 p-3">
            {planType !== 'premium' && (
              <ItemMenu icon={CrownIcon} label="Ver planos" recolhido={isCollapsed} ativo={activeView === 'pagamento'} onClick={() => ir('pagamento')} />
            )}
            <ItemMenu
              icon={MessageCircleIcon}
              label="Suporte no WhatsApp"
              recolhido={isCollapsed}
              onClick={() => window.open('https://wa.me/5511999999999', '_blank', 'noopener,noreferrer')}
            />
            <ItemMenu icon={SettingsIcon} label="Configurações" recolhido={isCollapsed} ativo={activeView === 'configuracoes'} onClick={() => ir('configuracoes')} />
            <ItemMenu icon={LogOutIcon} label="Sair" recolhido={isCollapsed} onClick={logout} />
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
