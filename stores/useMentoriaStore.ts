import { create } from 'zustand';
import { toast } from '../components/Sonner';
import { getCiclos, getDisciplinas, getPlanningConfig, getStudyPlans, getTrilhasPorSemana, religarEtapas } from '../services/geminiService';
import {
  aplicarPlanoDoMentor, getMentoria, getPlanoDoMentor, marcarRecadosVistos, type Mentoria,
} from '../services/mentoriaService';
import { desfazerMudancasNaSemana, getMetas } from '../services/metasService';
import type { StudyPlan } from '../types';
import { calcularAtualizacao, type EntradaAtualizacao, type ResultadoAtualizacao } from '../utils/atualizacaoPlano';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { getSegundaISO } from '../utils/metasDiarias';
import { useCiclosStore } from './useCiclosStore';
import { useDisciplinasStore } from './useDisciplinasStore';
import { useEditalStore } from './useEditalStore';
import { useEstudosStore } from './useEstudosStore';
import { useMetasStore } from './useMetasStore';

export interface Proposta extends ResultadoAtualizacao {
  planoId: string;
  versao: number;
  modo: EntradaAtualizacao['modo'];
}

interface MentoriaStore {
  planoId: string | null;
  mentoria: Mentoria | null;
  /** Preenchida quando há versão nova que muda alguma coisa para o aluno. */
  proposta: Proposta | null;
  ocupado: boolean;
  carregar: (planoId: string) => Promise<void>;
  /** Lê tudo de novo e calcula o que mudaria. null se falhar. */
  calcular: (modo: EntradaAtualizacao['modo']) => Promise<Proposta | null>;
  aplicar: (modo: EntradaAtualizacao['modo']) => Promise<boolean>;
  marcarRecados: () => Promise<void>;
}

/** Lê do banco, e não das stores, para não comparar com dados de outro edital ou de outra aba. */
const montarProposta = async (planoId: string, modo: EntradaAtualizacao['modo']): Promise<Proposta> => {
  const hoje = getSaoPauloDateISO();
  const [mentor, disciplinas, trilha, config, ciclos, planos, metas] = await Promise.all([
    getPlanoDoMentor(planoId), getDisciplinas(planoId), getTrilhasPorSemana(planoId), getPlanningConfig(planoId),
    getCiclos(planoId), getStudyPlans() as Promise<StudyPlan[]>, getMetas(planoId, getSegundaISO(hoje)),
  ]);
  const resultado = calcularAtualizacao({
    base: mentor.recebido,
    novo: mentor.atual,
    ids: mentor.ids,
    inicio: mentor.inicio,
    hoje,
    modo,
    aluno: {
      disciplinas,
      trilhas: trilha.trilhasPorSemana,
      conclusao: trilha.trilhaConclusao,
      minutosPorDia: config?.minutosPorDia ?? null,
      dataProva: planos.find(p => p.id === planoId)?.data_alvo?.slice(0, 10) ?? null,
      ciclos: ciclos.map(c => ({
        id: c.id,
        etapas: c.sessoes.map(s => ({ disciplina_id: s.disciplina_id, minutos: Math.round(s.tempo_previsto / 60) })),
      })),
      metasPendentes: metas.filter(m => m.status === 'pendente'),
    },
  });
  return { ...resultado, planoId, versao: mentor.versao, modo };
};

/** As telas guardam cópias em memória; sem isto, a próxima gravação traria a trilha antiga de volta. */
const recarregarTelas = async (planoId: string) => {
  const editais = (await getStudyPlans()) as StudyPlan[];
  const ativo = useEditalStore.getState().editalAtivo;
  if (ativo?.id !== planoId) return;
  useEditalStore.setState({ editais, editalAtivo: editais.find(e => e.id === planoId) ?? ativo });
  await Promise.all([
    useEstudosStore.getState().fetchTrilhas(planoId),
    useDisciplinasStore.getState().fetchDisciplinas(planoId),
    useCiclosStore.getState().fetchCiclos(planoId),
  ]);
  await useMetasStore.getState().carregar(planoId);
};

export const useMentoriaStore = create<MentoriaStore>((set, get) => ({
  planoId: null,
  mentoria: null,
  proposta: null,
  ocupado: false,

  carregar: async (planoId) => {
    if (get().ocupado) return;
    if (get().planoId !== planoId) set({ planoId, mentoria: null, proposta: null });
    try {
      const mentoria = await getMentoria(planoId);
      if (get().planoId !== planoId) return;
      set({ mentoria });
      if (!mentoria || mentoria.versao <= mentoria.versaoRecebida) {
        set({ proposta: null });
        return;
      }
      const proposta = await montarProposta(planoId, 'atualizar');
      if (get().planoId !== planoId || get().ocupado) return;
      if (proposta.resumo.length || proposta.mantidas) set({ proposta });
      // Nada muda para este aluno: só registra que ele já está na versão nova
      else await aplicarPlanoDoMentor(planoId, proposta.versao, proposta.mudancas);
    } catch (error) {
      // A tela inicial funciona sem a mentoria
      console.error('Falha ao carregar a mentoria:', error);
    }
  },

  calcular: async (modo) => {
    const { planoId } = get();
    if (!planoId) return null;
    try {
      return await montarProposta(planoId, modo);
    } catch (error) {
      console.error('Falha ao comparar com o plano do mentor:', error);
      toast.error('Não foi possível ler o plano do mentor. Tente de novo.');
      return null;
    }
  },

  aplicar: async (modo) => {
    const { planoId, ocupado } = get();
    if (!planoId || ocupado) return false;
    set({ ocupado: true });
    try {
      const proposta = await montarProposta(planoId, modo);
      await aplicarPlanoDoMentor(planoId, proposta.versao, proposta.mudancas);
      set({ proposta: null });
    } catch (error) {
      console.error('Falha ao aplicar o plano do mentor:', error);
      toast.error('Nada foi alterado. Não foi possível aplicar agora, tente de novo.');
      set({ ocupado: false });
      return false;
    }
    try {
      if (modo === 'restaurar' && useMetasStore.getState().motorAtivo) {
        await religarEtapas(planoId);
        await desfazerMudancasNaSemana(planoId);
      }
      await recarregarTelas(planoId);
      toast.success(modo === 'restaurar' ? 'Seu plano voltou ao do mentor.' : 'Plano atualizado.');
    } catch (error) {
      console.error('Falha ao recarregar depois de atualizar:', error);
      toast.warning('O plano foi atualizado. Recarregue a página para ver.');
    }
    set({ ocupado: false });
    get().carregar(planoId);
    return true;
  },

  marcarRecados: async () => {
    const { planoId, mentoria } = get();
    const ultimo = mentoria?.recados[0];
    if (!planoId || !mentoria || !ultimo) return;
    set({ mentoria: { ...mentoria, recados: mentoria.recados.map(r => ({ ...r, novo: false })) } });
    try {
      await marcarRecadosVistos(planoId, ultimo.criadoEm);
    } catch (error) {
      console.error('Falha ao marcar os recados:', error);
      if (get().planoId === planoId) set({ mentoria });
      toast.error('Não foi possível marcar como lido. Tente de novo.');
    }
  },
}));
