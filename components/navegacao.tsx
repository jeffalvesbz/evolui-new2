export interface TelaNavegacao {
  id: string;
  label: string;
}

export interface SecaoNavegacao {
  label: string;
  /** A primeira é a que abre pelo menu. */
  telas: TelaNavegacao[];
  /** A própria tela oferece a troca, então não há abas no alto. */
  semAbas?: boolean;
}

/** As quatro seções do app. As telas de cada uma viram abas no alto da página. */
export const SECOES: SecaoNavegacao[] = [
  { label: 'Hoje', telas: [{ id: 'dashboard', label: 'Hoje' }] },
  {
    label: 'Plano',
    semAbas: true,
    telas: [
      { id: 'planejamento', label: 'Semana' },
      { id: 'ciclos', label: 'Ciclo' },
      { id: 'edital', label: 'Edital' },
    ],
  },
  {
    label: 'Revisar',
    telas: [
      { id: 'revisoes', label: 'Revisões' },
      { id: 'flashcards', label: 'Flashcards' },
      { id: 'erros', label: 'Caderno de erros' },
    ],
  },
  {
    label: 'Progresso',
    telas: [
      { id: 'estatisticas', label: 'Desempenho' },
      { id: 'historico', label: 'Histórico' },
      { id: 'simulados', label: 'Simulados' },
    ],
  },
];

/** Só aparece para administradores, pelo menu da conta. */
export const SECAO_ADMIN: SecaoNavegacao = {
  label: 'Administrar',
  telas: [
    { id: 'admin-cargos', label: 'Cargos' },
    { id: 'admin-editais', label: 'Editais prontos' },
    { id: 'admin-flashcards', label: 'Flashcards prontos' },
  ],
};

export const secaoDaTela = (tela: string): SecaoNavegacao | undefined =>
  [...SECOES, SECAO_ADMIN].find(secao => secao.telas.some(t => t.id === tela));
