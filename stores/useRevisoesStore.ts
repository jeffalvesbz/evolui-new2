
import { create } from 'zustand';
import { Revisao } from '../types';
import { parseLocalDateISO } from '../utils/dateUtils';
import { startOfDay, isBefore } from 'date-fns';
import { getRevisoes, createRevisao, updateRevisaoApi, deleteRevisao } from '../services/geminiService';
import { deleteMetasDaRevisao } from '../services/metasService';
import { useEditalStore } from './useEditalStore';
import { toast } from '../components/Sonner';

interface RevisoesStore {
  revisoes: Revisao[];
  loading: boolean;
  error: string | null;

  fetchRevisoes: (studyPlanId: string) => Promise<void>;
  addRevisao: (revisaoData: Omit<Revisao, 'id' | 'studyPlanId'>) => Promise<Revisao>;
  updateRevisao: (id: string, updates: Partial<Revisao>) => Promise<void>;
  removeRevisao: (id: string) => Promise<void>;
}

export const useRevisoesStore = create<RevisoesStore>((set) => ({
  revisoes: [],
  loading: false,
  error: null,

  // ✅ Corrigido: Parâmetro renomeado para `studyPlanId` para consistência com o serviço.
  fetchRevisoes: async (studyPlanId: string) => {
    set({ loading: true, error: null });
    try {
      const revisoes = await getRevisoes(studyPlanId);

      // Calcular status de atraso imediatamente para evitar update extra
      const hoje = startOfDay(new Date());
      const revisoesProcessadas = revisoes.map(r => {
        const dataPrevista = startOfDay(parseLocalDateISO(r.data_prevista.slice(0, 10)));
        if (r.status === 'pendente' && isBefore(dataPrevista, hoje)) {
          return { ...r, status: 'atrasada' as const };
        }
        return r;
      });

      set({ revisoes: revisoesProcessadas, loading: false });
    } catch (e) {
      console.error("Failed to fetch revisoes:", e);
      toast.error("Não foi possível carregar as revisões.");
      set({ error: 'Falha ao buscar revisões', loading: false });
    }
  },
  addRevisao: async (revisaoData) => {
    const studyPlanId = useEditalStore.getState().editalAtivo?.id;
    if (!studyPlanId) throw new Error("Plano de estudo não selecionado");

    try {
      const newRevisao = await createRevisao(studyPlanId, revisaoData);
      set(state => ({ revisoes: [...state.revisoes, newRevisao] }));
      return newRevisao;
    } catch (e) {
      toast.error("Falha ao adicionar revisão.");
      throw e;
    }
  },
  updateRevisao: async (id, updates) => {
    try {
      const revisaoAtualizada = await updateRevisaoApi(id, updates);
      set(state => ({
        revisoes: state.revisoes.map(rev => rev.id === id ? revisaoAtualizada : rev)
      }));
    } catch (e) {
      toast.error("Falha ao atualizar revisão.");
      throw e;
    }
  },
  removeRevisao: async (id) => {
    try {
      // A atividade da fila sai junto; sem ela, a revisão ainda pode ser excluída
      await deleteMetasDaRevisao(id).catch(e => console.error('Falha ao tirar a revisão da fila:', e));
      await deleteRevisao(id);
      set(state => ({ revisoes: state.revisoes.filter(rev => rev.id !== id) }));
      toast.success("Revisão excluída.");
    } catch (e) {
      console.error('Falha ao remover revisão:', e);
      toast.error("Falha ao remover revisão.");
      throw e;
    }
  },
})
);
