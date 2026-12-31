import type { FC } from 'react';
import { BookOpenIcon, CheckIcon, FileTextIcon, HomeIcon, LandmarkIcon, ProgressIcon, RefreshCwIcon, UsersIcon, type IconProps } from './icons';

export interface Aba {
  /** Tela que a aba abre. */
  id: string;
  label: string;
}

/** Um item do menu. As telas dele aparecem como abas no topo da página. */
export interface Secao {
  label: string;
  Icone: FC<IconProps>;
  abas: Aba[];
}

const SECOES: Secao[] = [
  { label: 'Início', Icone: HomeIcon, abas: [{ id: 'dashboard', label: 'Início' }] },
  {
    label: 'Estudar',
    Icone: CheckIcon,
    abas: [{ id: 'atividades', label: 'Hoje' }, { id: 'planejamento', label: 'Minha semana' }],
  },
  {
    label: 'Questões',
    Icone: FileTextIcon,
    abas: [{ id: 'lancar', label: 'Lançar questões' }, { id: 'erros', label: 'Caderno de erros' }, { id: 'simulados', label: 'Simulados' }, { id: 'analise', label: 'Análise' }],
  },
  {
    label: 'Revisar',
    Icone: RefreshCwIcon,
    abas: [{ id: 'revisoes', label: 'Revisões' }, { id: 'flashcards', label: 'Flashcards' }],
  },
  {
    label: 'Desempenho',
    Icone: ProgressIcon,
    abas: [{ id: 'estatisticas', label: 'Progresso' }, { id: 'horas', label: 'Horas' }, { id: 'historico', label: 'Histórico' }],
  },
  {
    label: 'Meu plano',
    Icone: LandmarkIcon,
    abas: [{ id: 'edital', label: 'Matérias' }, { id: 'horarios', label: 'Rotina' }],
  },
];

/** Os recados só aparecem em planos que vieram de um mentor; Administrar, só para administradores. */
export const montarSecoes = (temMentor: boolean, isAdmin: boolean): Secao[] => [
  ...SECOES,
  {
    label: 'Materiais',
    Icone: BookOpenIcon,
    abas: [{ id: 'materiais', label: 'Materiais' }, { id: 'anotacoes', label: 'Anotações' }, ...(temMentor ? [{ id: 'recados', label: 'Recados' }] : [])],
  },
  ...(isAdmin ? [{
    label: 'Administrar',
    Icone: UsersIcon,
    abas: [{ id: 'admin-cargos', label: 'Cargos' }, { id: 'admin-editais', label: 'Editais prontos' }, { id: 'admin-flashcards', label: 'Flashcards prontos' }],
  }] : []),
];

/** Telas que já carregam o plano do dia por conta própria. */
export const TELAS_DO_PLANO = ['dashboard', 'atividades', 'planejamento', 'edital', 'ciclos', 'horarios', 'materiais'];

/** Telas abertas de dentro de uma aba: o menu continua mostrando a aba de onde vieram. */
export const abaDaTela = (view: string) => (view === 'ciclos' ? 'horarios' : view);
