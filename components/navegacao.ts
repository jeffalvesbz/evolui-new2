import type { FC } from 'react';
import {
  BarChart3Icon, BookCopyIcon, CalendarDaysIcon, CheckIcon, ClockIcon, FileTextIcon, HistoryIcon, HomeIcon, LandmarkIcon, LayersIcon, MessageCircleIcon,
  BookOpenIcon, EditIcon, LinkIcon, PlusIcon, ProgressIcon, RefreshCwIcon, RepeatIcon, SlidersIcon, TimerIcon, UsersIcon, type IconProps,
} from './icons';

export interface ItemMenu {
  /** Tela que o item abre. */
  id: string;
  label: string;
  Icone: FC<IconProps>;
}

export interface GrupoMenu {
  label: string;
  itens: ItemMenu[];
}

export const GRUPOS: GrupoMenu[] = [
  {
    label: 'Estudar',
    itens: [
      { id: 'dashboard', label: 'Início', Icone: HomeIcon },
      { id: 'atividades', label: 'Atividades de hoje', Icone: CheckIcon },
      { id: 'planejamento', label: 'Minha semana', Icone: CalendarDaysIcon },
    ],
  },
  {
    label: 'Questões',
    itens: [
      { id: 'lancar', label: 'Lançar questões', Icone: PlusIcon },
      { id: 'erros', label: 'Caderno de erros', Icone: BookCopyIcon },
      { id: 'simulados', label: 'Simulados', Icone: FileTextIcon },
      { id: 'analise', label: 'Análise de questões', Icone: BarChart3Icon },
    ],
  },
  {
    label: 'Revisar',
    itens: [
      { id: 'revisoes', label: 'Revisões', Icone: RefreshCwIcon },
      { id: 'flashcards', label: 'Flashcards', Icone: LayersIcon },
    ],
  },
  {
    label: 'Desempenho',
    itens: [
      { id: 'estatisticas', label: 'Progresso do plano', Icone: ProgressIcon },
      { id: 'horas', label: 'Horas de estudo', Icone: ClockIcon },
      { id: 'historico', label: 'Histórico', Icone: HistoryIcon },
    ],
  },
  {
    label: 'Meu plano',
    itens: [
      { id: 'edital', label: 'Edital', Icone: LandmarkIcon },
      { id: 'ciclos', label: 'Ciclo de matérias', Icone: RepeatIcon },
      { id: 'materias', label: 'Matérias', Icone: BookOpenIcon },
      { id: 'horarios', label: 'Horários', Icone: TimerIcon },
      { id: 'ajustar', label: 'Ajustar plano', Icone: SlidersIcon },
    ],
  },
];

/** Os recados só aparecem em planos que vieram de um mentor. */
export const grupoApoio = (temMentor: boolean): GrupoMenu => ({
  label: 'Apoio',
  itens: [
    { id: 'materiais', label: 'Materiais', Icone: LinkIcon },
    { id: 'anotacoes', label: 'Anotações', Icone: EditIcon },
    ...(temMentor ? [{ id: 'recados', label: 'Recados do mentor', Icone: MessageCircleIcon }] : []),
  ],
});

/** Só para administradores. */
export const GRUPO_ADMIN: GrupoMenu = {
  label: 'Administrar',
  itens: [
    { id: 'admin-cargos', label: 'Cargos', Icone: UsersIcon },
    { id: 'admin-editais', label: 'Editais prontos', Icone: LandmarkIcon },
    { id: 'admin-flashcards', label: 'Flashcards prontos', Icone: LayersIcon },
  ],
};

/** Telas que já carregam o plano do dia por conta própria. */
export const TELAS_DO_PLANO = ['dashboard', 'atividades', 'planejamento', 'edital', 'ciclos', 'materias', 'horarios', 'materiais', 'ajustar'];
