import type React from 'react';
import {
  BarChart3Icon, BookCopyIcon, CalendarClockIcon, ClipboardListIcon, FileTextIcon, HistoryIcon, LandmarkIcon,
  LayersIcon, LayoutGridIcon, PencilRulerIcon, RepeatIcon, TrophyIcon, UsersIcon, type IconProps,
} from './icons';

export interface ItemNavegacao {
  id: string;
  label: string;
  icon: React.FC<IconProps>;
}

export interface GrupoNavegacao {
  titulo: string | null;
  itens: ItemNavegacao[];
}

/** Menu do app, agrupado pelo que a pessoa quer fazer. */
export const GRUPOS_NAVEGACAO: GrupoNavegacao[] = [
  { titulo: null, itens: [{ id: 'dashboard', label: 'Hoje', icon: LayoutGridIcon }] },
  {
    titulo: 'Planejar',
    itens: [
      { id: 'edital', label: 'Edital', icon: LandmarkIcon },
      { id: 'planejamento', label: 'Trilha da semana', icon: ClipboardListIcon },
      { id: 'ciclos', label: 'Ciclos', icon: RepeatIcon },
    ],
  },
  {
    titulo: 'Praticar',
    itens: [
      { id: 'quiz', label: 'Questões', icon: TrophyIcon },
      { id: 'flashcards', label: 'Flashcards', icon: LayersIcon },
      { id: 'simulados', label: 'Simulados', icon: FileTextIcon },
      { id: 'corretor', label: 'Redação', icon: PencilRulerIcon },
    ],
  },
  {
    titulo: 'Fixar',
    itens: [
      { id: 'revisoes', label: 'Revisões', icon: CalendarClockIcon },
      { id: 'erros', label: 'Caderno de erros', icon: BookCopyIcon },
    ],
  },
  {
    titulo: 'Acompanhar',
    itens: [
      { id: 'estatisticas', label: 'Desempenho', icon: BarChart3Icon },
      { id: 'historico', label: 'Histórico', icon: HistoryIcon },
    ],
  },
];

/** Só aparece para administradores. */
export const GRUPO_ADMIN: GrupoNavegacao = {
  titulo: 'Administrar',
  itens: [
    { id: 'admin-cargos', label: 'Cargos', icon: UsersIcon },
    { id: 'admin-editais', label: 'Editais prontos', icon: LandmarkIcon },
    { id: 'admin-flashcards', label: 'Flashcards prontos', icon: LayersIcon },
  ],
};
