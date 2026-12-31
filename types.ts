// This file defines the types for the application.

export interface StudyPlan {
  id: string;
  nome: string;
  descricao: string;
  data_alvo: string;
  banca?: string;
  orgao?: string;
}

/** O que o plano agenda sozinho para cada assunto. */
export type EtapaEstudo = 'teoria' | 'questao' | 'revisao';

export interface Topico {
  id: string;
  titulo: string;
  concluido: boolean;
  nivelDificuldade: NivelDificuldade;
  ultimaRevisao: string | null;
  proximaRevisao: string | null;
  ordem?: number | null;
  ativo?: boolean;
  /** Etapas ligadas; vazio = as da matéria. */
  etapas?: EtapaEstudo[] | null;
}

export interface Disciplina {
  id: string;
  nome: string;
  progresso: number;
  anotacoes: string;
  topicos: Topico[];
  studyPlanId: string;
  is_deck_only?: boolean;
  ativo?: boolean;
  /** Etapas ligadas; vazio = todas. */
  etapas?: EtapaEstudo[] | null;
}

export interface SessaoEstudo {
  id: string;
  topico_id: string;
  tempo_estudado: number; // in seconds
  data_estudo: string;
  comentarios?: string;
  studyPlanId: string;
  questoes_certas?: number;
  questoes_erradas?: number;
  banca?: string;
  is_cebraspe?: boolean;
  created_at?: string;
}

export interface SessaoCiclo {
  id: string;
  ordem: number;
  disciplina_id: string;
  tempo_previsto: number; // in seconds
}

export interface Ciclo {
  id: string;
  nome: string;
  sessoes: SessaoCiclo[];
  studyPlanId: string;
  /** Índice da próxima etapa a entrar na fila. Ausente enquanto o banco não tem a coluna. */
  posicao?: number;
}

export interface Revisao {
  id: string;
  topico_id: string;
  disciplinaId: string;
  conteudo: string;
  data_prevista: string;
  data_conclusao?: string; // Data em que a revisão foi concluída
  status: RevisaoStatus;
  origem: OrigemRevisao;
  dificuldade: NivelDificuldade;
  studyPlanId: string;
}

// Tipos para enums do banco de dados
export type EstiloFlashcard = 'direto' | 'explicativo' | 'completar';
export type FriendshipStatus = 'pending' | 'accepted' | 'declined' | 'blocked';
export type GrupoTipo = 'clube' | 'estudo' | 'competicao';
export type TipoAcessoGrupo = 'aberto' | 'fechado' | 'privado';
export type RevisaoStatus = 'pendente' | 'concluida' | 'atrasada';
export type NivelDificuldade = 'fácil' | 'médio' | 'difícil' | 'desconhecido';
export type OrigemRevisao = 'flashcard' | 'erro' | 'manual' | 'teorica';
export type PeriodoRanking = 'diario' | 'semanal' | 'mensal';

export interface Flashcard {
  id: string;
  topico_id: string;
  pergunta: string;
  resposta: string;
  // SRS Properties
  interval: number; // in days
  easeFactor: number; // multiplier
  dueDate: string; // ISO string date
  estilo?: EstiloFlashcard;
  tags?: string[]; // Tags para categorização e busca
  _contentLoaded?: boolean; // Flag para indicar se o conteúdo completo foi carregado
  is_default?: boolean; // Flashcards importados de decks padrão (não podem ser exportados)
}

// Tipos para sincronização de sessões de estudo
export interface FlashcardStudySession {
  id: string;
  user_id: string;
  deck_id: string;
  current_index: number;
  deck_data: string[]; // Array de flashcard IDs
  answers: Record<number, 'errei' | 'dificil' | 'bom' | 'facil'>;
  session_start_time: string;
  last_updated: string;
}

// Tipo para histórico de revisões
export interface FlashcardReview {
  id: string;
  user_id: string;
  flashcard_id: string;
  quality: 0 | 1 | 2 | 3 | 4 | 5;
  response_time_ms?: number;
  reviewed_at: string;
}

// Tipo para estatísticas de flashcards
export interface FlashcardStats {
  cardsStudiedToday: number;
  cardsStudiedThisWeek: number;
  totalReviews: number;
  accuracyRate: number; // 0-100
  currentStreak: number;
  bestStreak: number;
  reviewsByDay: { date: string; count: number }[]; // Para heatmap
  accuracyByDisciplina: { disciplinaId: string; nome: string; accuracy: number }[];
}

export interface RevisaoErro {
  data: string;
  status: 'pendente' | 'revisado';
}

export interface CadernoErro {
  id: string;
  disciplina: string;
  disciplinaId: string;
  assunto: string;
  descricao: string;
  topicoId?: string; // Tópico do edital
  topicoTitulo?: string;
  resolvido: boolean;
  data: string; // ISO string date
  proximaRevisao?: string; // ISO string date
  nivelDificuldade?: 'fácil' | 'médio' | 'difícil';
  revisoes?: RevisaoErro[];
  observacoes?: string;
  studyPlanId: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface DashboardStats {
  dailyGoalHours: number;
  weeklyGoalHours: number;
  streakDays: number;
  revisionsCount: number;
  errorsResolvedCount: number;
  activeEdital: string;
  studiesCompleted: number;
  activeDisciplines: number;
  totalTimeToday: string;
}

export type Theme = 'light' | 'dark';

// Tipos para o sistema de Amigos (usando o tipo definido acima)
export interface Friendship {
  id: string;
  user_id_1: string; // requester
  user_id_2: string; // receiver
  status: FriendshipStatus;
  created_at: string;
}

export interface FriendRequest {
  friendship_id: string;
  requester_id: string;
  requester_name: string;
}

export interface Simulation {
  id: string;
  name: string;
  correct: number;
  wrong: number;
  blank?: number;
  duration_minutes: number; // Campo do banco em snake_case
  notes?: string;
  date: string; // ISO string
  studyPlanId: string; // Campo mapeado do banco
  is_cebraspe?: boolean; // Campo do banco em snake_case
}

