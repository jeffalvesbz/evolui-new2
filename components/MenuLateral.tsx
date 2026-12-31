import React, { useEffect } from 'react';
import { useSecoes } from '../hooks/useSecoes';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore } from '../stores/useMentoriaStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { Marca } from './Marca';
import { abaDaTela, TELAS_DO_PLANO } from './navegacao';
import {
  Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, useSidebar,
} from './shadcn/sidebar';

interface MenuLateralProps {
  activeView: string;
  setActiveView: (view: string) => void;
}

const MenuLateral: React.FC<MenuLateralProps> = ({ activeView, setActiveView }) => {
  const { secoes, contadores } = useSecoes();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  const { studyPlanId, carregar } = useMetasStore();
  const { planoId, carregar: carregarMentoria } = useMentoriaStore();
  const { setOpenMobile } = useSidebar();

  // Os contadores precisam do plano mesmo quando a pessoa entra direto por outra tela
  const faltaCarregar = !!editalId && !bloqueado && studyPlanId !== editalId && !TELAS_DO_PLANO.includes(activeView);
  useEffect(() => {
    if (faltaCarregar && editalId) carregar(editalId);
  }, [faltaCarregar, editalId, carregar]);
  // O Início confere os recados toda vez que abre
  const faltaMentoria = !!editalId && planoId !== editalId && activeView !== 'dashboard';
  useEffect(() => {
    if (faltaMentoria && editalId) carregarMentoria(editalId);
  }, [faltaMentoria, editalId, carregarMentoria]);

  const abrir = (id: string) => {
    setOpenMobile(false);
    setActiveView(id);
  };

  return (
    <Sidebar data-tutorial="sidebar">
      <SidebarHeader>
        <button type="button" onClick={() => abrir('dashboard')} aria-label="Eleva, ir para o início" className="min-h-11 text-white">
          <Marca className="!text-[28px]" />
        </button>
      </SidebarHeader>
      <SidebarContent aria-label="Principal">
        <SidebarMenu className="gap-1 pt-4">
          {secoes.map(({ label, Icone, abas }) => {
            const total = abas.reduce((soma, a) => soma + (contadores[a.id] ?? 0), 0);
            return (
              <li key={label}>
                <SidebarMenuButton isActive={abas.some(a => a.id === abaDaTela(activeView))} onClick={() => abrir(abas[0].id)} className="lg:min-h-11">
                  <Icone />
                  {label}
                  {total > 0 && <SidebarMenuBadge>{total}</SidebarMenuBadge>}
                </SidebarMenuButton>
              </li>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>
  );
};

export default MenuLateral;
