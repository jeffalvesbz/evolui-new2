import React, { useEffect } from 'react';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore } from '../stores/useMentoriaStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { useUiStore } from '../stores/useUiStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { Marca } from './Marca';
import { GRUPOS, GRUPO_ADMIN, GRUPO_APOIO, TELAS_DO_PLANO } from './navegacao';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, useSidebar,
} from './shadcn/sidebar';

interface MenuLateralProps {
  activeView: string;
  setActiveView: (view: string) => void;
}

const MenuLateral: React.FC<MenuLateralProps> = ({ activeView, setActiveView }) => {
  const isAdmin = useIsAdmin();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  const { metas, hoje, studyPlanId, carregar } = useMetasStore();
  const { mentoria, planoId, carregar: carregarMentoria } = useMentoriaStore();
  const revisoes = useRevisoesStore(state => state.revisoes);
  const abrirEstudoAvulso = useUiStore(state => state.openEstudoAvulso);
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

  const doMentor = planoId === editalId ? mentoria : null;
  const hojeReal = getSaoPauloDateISO();
  const contadores: Record<string, number> = {
    atividades: studyPlanId === editalId ? metas.filter(m => m.status === 'pendente' && m.data_planejada <= hoje).length : 0,
    revisoes: editalId ? revisoes.filter(r => r.status !== 'concluida' && r.data_prevista.slice(0, 10) <= hojeReal).length : 0,
    recados: doMentor?.recados.filter(r => r.novo).length ?? 0,
  };
  const grupos = [...GRUPOS, ...(doMentor ? [GRUPO_APOIO] : []), ...(isAdmin ? [GRUPO_ADMIN] : [])];

  const abrir = (id: string) => {
    setOpenMobile(false);
    if (id === 'lancar') abrirEstudoAvulso();
    else setActiveView(id);
  };

  return (
    <Sidebar data-tutorial="sidebar">
      <SidebarHeader>
        <button type="button" onClick={() => abrir('dashboard')} aria-label="Eleva, ir para o início" className="min-h-11 text-white">
          <Marca className="!text-[28px]" />
        </button>
      </SidebarHeader>
      <SidebarContent aria-label="Principal">
        {grupos.map(grupo => (
          <SidebarGroup key={grupo.label}>
            <SidebarGroupLabel>{grupo.label}</SidebarGroupLabel>
            <SidebarMenu>
              {grupo.itens.filter(item => item.id !== 'lancar' || editalId).map(({ id, label, Icone }) => (
                <li key={id}>
                  <SidebarMenuButton isActive={id === activeView} onClick={() => abrir(id)}>
                    <Icone />
                    {label}
                    {contadores[id] > 0 && <SidebarMenuBadge>{contadores[id]}</SidebarMenuBadge>}
                  </SidebarMenuButton>
                </li>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
};

export default MenuLateral;
