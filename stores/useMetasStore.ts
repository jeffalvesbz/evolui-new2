import { create } from 'zustand';
import { toast } from '../components/Sonner';
import { scheduleAutoRevisoes } from '../hooks/useAutoRevisoes';
import {
  deleteRevisao,
  getDisciplinas,
  getPlanningConfig,
  getTrilhasPorSemana,
  savePlanningConfig,
} from '../services/geminiService';
import {
  createMetas,
  deleteMetasPendentes,
  getCadernos,
  getMetas,
  regravarMetas,
  updateMeta,
  updateStatusMetas,
} from '../services/metasService';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import {
  Cadernos,
  EfeitosConclusao,
  MetaDiaria,
  MinutosPorDia,
  ModalidadeMeta,
  Orientacao,
  Pausa,
  SEM_CADERNOS,
  adiarPelaPausa,
  getSegundaISO,
  isMetaDeEstudo,
  lerChaveOrigem,
  pausadoDesde,
  replanejarMetas,
  sincronizarComTrilha,
} from '../utils/metasDiarias';
import { useDisciplinasStore } from './useDisciplinasStore';
import { useEstudosStore } from './useEstudosStore';
import { useRevisoesStore } from './useRevisoesStore';

const INTERVALOS_REVISAO = [1, 7, 30, 60];

export interface DadosConclusao {
  minutos: number;
  questoesCertas: number;
  questoesErradas: number;
  /** Obrigatória em metas de estudo. */
  decisao?: 'terminei' | 'mais_tempo';
  minutosExtra?: number;
  /** Assunto escolhido quando a meta da IA não corresponde a um tópico do edital. */
  topico?: { disciplinaId: string; topicoId: string };
}

interface MetasStore {
  studyPlanId: string | null;
  hoje: string;
  metas: MetaDiaria[];
  /** Dica e link do mentor, por chave_origem da meta. */
  orientacoes: Record<string, Orientacao>;
  cadernos: Cadernos;
  minutosPorDia: MinutosPorDia | null;
  /** Máximo de matérias com teoria no mesmo dia; null = sem limite. */
  limiteTeoria: number | null;
  pausas: Pausa[];
  precisaHoras: boolean;
  loading: boolean;
  erro: boolean;
  /** Evita clique duplo e ações simultâneas. */
  ocupado: boolean;

  carregar: (studyPlanId: string) => Promise<void>;
  salvarRotina: (minutos: MinutosPorDia, limiteTeoria: number | null) => Promise<boolean>;
  pausar: () => Promise<boolean>;
  retomar: () => Promise<boolean>;
  editarMeta: (id: string, updates: { modalidade: ModalidadeMeta; minutos: number }) => Promise<boolean>;
  concluirMeta: (id: string, dados: DadosConclusao) => Promise<boolean>;
  desfazerConclusao: (id: string) => Promise<boolean>;
}

/** Marca ou desmarca o item na trilha, só se ele ainda estiver lá. */
const marcarNaTrilha = (meta: MetaDiaria, concluido: boolean) => {
  if (!meta.chave_origem) return;
  const { semana, dia, item } = lerChaveOrigem(meta.chave_origem);
  const estudos = useEstudosStore.getState();
  const itens = estudos.trilhasPorSemana[semana]?.[dia] ?? [];
  if (!itens.some(texto => texto === item || texto.includes(`"${item}"`))) return;
  if (estudos.isTopicoConcluidoNaTrilha(semana, dia, item) !== concluido) {
    estudos.toggleTopicoConcluidoNaTrilha(semana, dia, item);
  }
};

/** O mesmo tópico repetido no dia usa uma única marca na trilha: só marca na última ocorrência. */
const ehUltimaOcorrencia = (meta: MetaDiaria, metas: MetaDiaria[]) => {
  if (!meta.chave_origem) return false;
  const prefixo = meta.chave_origem.slice(0, meta.chave_origem.lastIndexOf('|') + 1);
  return !metas.some(m => m.id !== meta.id && m.status === 'pendente' && m.chave_origem?.startsWith(prefixo));
};

export const useMetasStore = create<MetasStore>((set, get) => {
  // Uma carga mais antiga não pode sobrescrever o resultado de uma ação mais nova.
  let versao = 0;

  /** Replaneja, atualiza a tela e grava só as datas que mudaram. */
  const aplicar = async (metas: MetaDiaria[]) => {
    const hoje = getSaoPauloDateISO();
    // Com o plano pausado, nada muda de lugar até retomar
    if (pausadoDesde(get().pausas)) {
      set({ hoje, metas, precisaHoras: false });
      return;
    }
    const resultado = replanejarMetas(metas, get().minutosPorDia, hoje, get().limiteTeoria);
    set({ hoje, metas: resultado.metas, precisaHoras: resultado.precisaHoras });

    const alteradas = resultado.metas.filter((meta, i) => meta !== metas[i]);
    const gravacoes = await Promise.allSettled(
      alteradas.map(meta => updateMeta(meta.id, { data_planejada: meta.data_planejada }))
    );
    if (gravacoes.some(g => g.status === 'rejected')) {
      console.error('Falha ao gravar o replanejamento:', gravacoes);
      toast.error('O replanejamento não foi salvo por completo. Ele será refeito na próxima abertura.');
    }
  };

  /** Relê antes de gravar para não perder o resto da configuração. */
  const salvarConfig = async (mudancas: { minutosPorDia?: MinutosPorDia; limiteTeoria?: number | null; pausas?: Pausa[] }) => {
    const { studyPlanId } = get();
    if (!studyPlanId) throw new Error('Nenhum plano de estudo ativo.');
    const config = (await getPlanningConfig(studyPlanId)) ?? {};
    await savePlanningConfig(studyPlanId, { ...config, ...mudancas });
    set(mudancas);
  };

  /** Executa uma ação por vez e invalida cargas em andamento. */
  const executar = async (mensagemErro: string, acao: () => Promise<void>): Promise<boolean> => {
    if (get().ocupado) return false;
    versao++;
    set({ ocupado: true, loading: false });
    try {
      await acao();
      return true;
    } catch (error) {
      console.error(mensagemErro, error);
      toast.error(mensagemErro);
      return false;
    } finally {
      set({ ocupado: false });
    }
  };

  return {
    studyPlanId: null,
    hoje: getSaoPauloDateISO(),
    metas: [],
    orientacoes: {},
    cadernos: SEM_CADERNOS,
    minutosPorDia: null,
    limiteTeoria: null,
    pausas: [],
    precisaHoras: false,
    loading: false,
    erro: false,
    ocupado: false,

    carregar: async (studyPlanId) => {
      if (get().ocupado) return;
      const minhaVersao = ++versao;
      const atual = () => minhaVersao === versao;
      const trocouPlano = get().studyPlanId !== studyPlanId;
      set({
        studyPlanId,
        loading: true,
        erro: false,
        ...(trocouPlano ? { metas: [], minutosPorDia: null, limiteTeoria: null, pausas: [], precisaHoras: false } : {}),
      });

      try {
        const hoje = getSaoPauloDateISO();
        // Lê direto do banco: as stores podem ainda ter dados de outro edital
        const [trilha, disciplinas, config, cadernos] = await Promise.all([
          getTrilhasPorSemana(studyPlanId),
          getDisciplinas(studyPlanId),
          getPlanningConfig(studyPlanId),
          // Sem os cadernos, a fila continua funcionando
          getCadernos(studyPlanId).catch(error => {
            console.error('Falha ao carregar os cadernos:', error);
            return SEM_CADERNOS;
          }),
        ]);
        const pausas: Pausa[] = config?.pausas ?? [];
        // Durante a pausa, as semanas que passam continuam valendo
        const referencia = pausadoDesde(pausas) ?? hoje;
        const segunda = getSegundaISO(referencia);
        const existentes = await getMetas(studyPlanId, segunda, hoje);
        if (!atual()) return;

        const { novas, removerIds, concluirIds, orientacoes } = sincronizarComTrilha({
          studyPlanId,
          trilhas: trilha.trilhasPorSemana,
          trilhaConclusao: trilha.trilhaConclusao,
          disciplinas,
          metas: existentes,
          hoje: referencia,
        });
        let metas = existentes;
        if (novas.length || removerIds.length || concluirIds.length) {
          await deleteMetasPendentes(removerIds);
          await updateStatusMetas(concluirIds, 'pendente', {
            status: 'concluida',
            data_conclusao: hoje,
            efeitos: { trilhaMarcada: true },
          });
          await createMetas(novas);
          metas = await getMetas(studyPlanId, segunda, hoje);
          if (!atual()) return;
        }

        set({ minutosPorDia: config?.minutosPorDia ?? null, limiteTeoria: config?.limiteTeoria ?? null, pausas, orientacoes, cadernos });
        await aplicar(metas);
      } catch (error) {
        console.error('Falha ao carregar as metas do dia:', error);
        if (atual()) set({ erro: true });
      } finally {
        if (atual()) set({ loading: false });
      }
    },

    salvarRotina: (minutosPorDia, limiteTeoria) =>
      executar('Não foi possível salvar as horas de estudo.', async () => {
        await salvarConfig({ minutosPorDia, limiteTeoria });
        await aplicar(get().metas);
      }),

    pausar: () =>
      executar('Não foi possível pausar o plano.', async () => {
        const { pausas } = get();
        if (pausadoDesde(pausas)) return;
        await salvarConfig({ pausas: [...pausas, { inicio: getSaoPauloDateISO(), fim: null }] });
        toast.success('Plano pausado.');
      }),

    retomar: () =>
      executar('Não foi possível retomar o plano. Tente de novo.', async () => {
        const { pausas, studyPlanId } = get();
        const inicio = pausadoDesde(pausas);
        if (!inicio || !studyPlanId) return;
        const hoje = getSaoPauloDateISO();
        const metas = await getMetas(studyPlanId, getSegundaISO(inicio), hoje);
        const adiadas = adiarPelaPausa(metas, inicio, hoje);

        // A pausa acaba antes de mover as metas: repetir a mudança de datas adiaria tudo em dobro
        await salvarConfig({
          pausas: inicio === hoje ? pausas.filter(p => p.fim) : pausas.map(p => (p.fim ? p : { ...p, fim: hoje })),
        });
        try {
          await regravarMetas(adiadas);
        } catch (error) {
          await salvarConfig({ pausas });
          throw error;
        }
        const novas = new Map(adiadas.map(m => [m.id, m]));
        await aplicar(metas.map(m => novas.get(m.id) ?? m));
        toast.success('Plano retomado.');
      }),

    editarMeta: (id, updates) =>
      executar('Não foi possível alterar a meta.', async () => {
        const salva = await updateMeta(id, updates);
        if (!salva) throw new Error('A meta não está mais pendente.');
        await aplicar(get().metas.map(m => (m.id === id ? salva : m)));
      }),

    concluirMeta: (id, dados) =>
      executar('Não foi possível concluir a meta.', async () => {
        const { metas, studyPlanId } = get();
        const meta = metas.find(m => m.id === id);
        if (!meta || !studyPlanId || meta.status !== 'pendente') throw new Error('Meta não está pendente.');

        const estudo = isMetaDeEstudo(meta.modalidade);
        if (estudo && !dados.decisao) throw new Error('Escolha se terminou o assunto.');

        const topicoId = meta.topico_id ?? dados.topico?.topicoId;
        const disciplinaId = meta.disciplina_id ?? dados.topico?.disciplinaId;
        if (!topicoId) throw new Error('Escolha o assunto do edital.');
        const encontrado = useDisciplinasStore.getState().findTopicById(topicoId);
        const terminou = estudo && dados.decisao === 'terminei';
        const hoje = getSaoPauloDateISO();
        const temQuestoes = dados.questoesCertas + dados.questoesErradas > 0;

        // 1. Sessão, pelo mesmo caminho do restante do app
        const sessao = await useEstudosStore.getState().addSessao({
          topico_id: topicoId,
          tempo_estudado: Math.round(dados.minutos * 60),
          data_estudo: hoje,
          ...(meta.origem === 'trilha' ? { comentarios: 'ORIGEM_TRILHA:true' } : {}),
          ...(temQuestoes
            ? { questoes_certas: dados.questoesCertas, questoes_erradas: dados.questoesErradas }
            : {}),
        });

        // 2. Meta. Os efeitos são gravados junto, para o desfazer funcionar mesmo se algo falhar depois
        const canceladas = terminou
          ? metas.filter(
              m => m.id !== id && m.status === 'pendente' && m.topico_id === topicoId && isMetaDeEstudo(m.modalidade)
            )
          : [];
        const canceladasIds = canceladas.map(m => m.id);
        const efeitos: EfeitosConclusao = {
          metasCanceladas: canceladasIds,
          trilhaMarcada: ehUltimaOcorrencia(meta, metas.filter(m => !canceladasIds.includes(m.id))),
          ...(estudo && dados.decisao === 'mais_tempo' ? { metaExtraId: crypto.randomUUID() } : {}),
          ...(terminou && encontrado && !encontrado.topico.concluido
            ? { topicoConcluido: { disciplinaId: encontrado.disciplina.id, topicoId } }
            : {}),
        };
        let concluida: MetaDiaria;
        try {
          const salva = await updateMeta(id, {
            status: 'concluida',
            data_conclusao: hoje,
            sessao_id: sessao.id,
            topico_id: topicoId,
            disciplina_id: disciplinaId ?? null,
            disciplina_nome: encontrado?.disciplina.nome ?? meta.disciplina_nome,
            efeitos,
          });
          if (!salva) throw new Error('A meta já foi concluída em outro lugar.');
          concluida = salva;
        } catch (error) {
          await useEstudosStore.getState().removeSessao(sessao.id);
          throw error;
        }
        if (useEstudosStore.getState().sessaoAtual?.metaId === id) {
          useEstudosStore.getState().descartarSessao();
        }

        // 3. Efeitos. A meta já está salva: uma falha aqui avisa, mas não a desfaz
        let proximas = metas.map(m => (m.id === id ? concluida : m));
        const falhas: string[] = [];
        const tentar = async (nome: string, passo: () => Promise<void>) => {
          try {
            await passo();
          } catch (error) {
            console.error(`Falha ao ${nome}:`, error);
            falhas.push(nome);
          }
        };

        if (efeitos.trilhaMarcada) marcarNaTrilha(meta, true);
        if (canceladasIds.length) {
          await tentar('cancelar os estudos pendentes', async () => {
            await updateStatusMetas(canceladasIds, 'pendente', { status: 'cancelada' });
            proximas = proximas.map(m => (canceladasIds.includes(m.id) ? { ...m, status: 'cancelada' as const } : m));
          });
        }
        if (efeitos.metaExtraId) {
          await tentar('criar a meta extra', async () => {
            const ordens = metas.filter(m => m.data_original === hoje).map(m => m.ordem);
            const criadas = await createMetas([
              {
                ...concluida,
                id: efeitos.metaExtraId,
                minutos: dados.minutosExtra ?? meta.minutos,
                data_original: hoje,
                data_planejada: hoje,
                ordem: Math.max(-1, ...ordens) + 1,
                status: 'pendente',
                origem: 'extra',
                chave_origem: null,
                data_conclusao: null,
                sessao_id: null,
                efeitos: null,
              },
            ]);
            proximas = [...proximas, ...criadas];
          });
        }
        if (terminou && encontrado) {
          if (efeitos.topicoConcluido) {
            await tentar('marcar o assunto como concluído', () =>
              useDisciplinasStore.getState().updateTopico(encontrado.disciplina.id, topicoId, { concluido: true })
            );
          }
          const antes = new Set(useRevisoesStore.getState().revisoes.map(r => r.id));
          await tentar('agendar as revisões', async () => {
            await scheduleAutoRevisoes({
              disciplinaId: encontrado.disciplina.id,
              disciplinaNome: encontrado.disciplina.nome,
              topicoId,
              topicoNome: encontrado.topico.titulo,
              intervals: INTERVALOS_REVISAO,
            });
          });
          const criadas = useRevisoesStore
            .getState()
            .revisoes.filter(r => r.topico_id === topicoId && !antes.has(r.id))
            .map(r => r.id);
          if (criadas.length) {
            await tentar('registrar as revisões para desfazer', async () => {
              const salva = await updateMeta(id, { efeitos: { ...efeitos, revisoesCriadas: criadas } }, 'concluida');
              if (salva) proximas = proximas.map(m => (m.id === id ? salva : m));
            });
          }
        }

        await aplicar(proximas);
        if (falhas.length) toast.warning(`Meta concluída, mas não foi possível ${falhas.join(' e ')}.`);
        else toast.success('Meta concluída!');
      }),

    desfazerConclusao: (id) =>
      executar('Não foi possível desfazer. Tente de novo.', async () => {
        const meta = get().metas.find(m => m.id === id);
        if (!meta || meta.status !== 'concluida') throw new Error('Meta não está concluída.');
        const efeitos = meta.efeitos ?? {};
        const canceladas = efeitos.metasCanceladas ?? [];
        const revisoes = efeitos.revisoesCriadas ?? [];

        // A meta volta a pendente por último: se algo falhar antes, dá para desfazer de novo
        if (meta.sessao_id && !(await useEstudosStore.getState().removeSessao(meta.sessao_id))) {
          throw new Error('A sessão não foi removida.');
        }
        await updateStatusMetas(canceladas, 'cancelada', { status: 'pendente' });
        if (efeitos.metaExtraId) await deleteMetasPendentes([efeitos.metaExtraId]);
        if (efeitos.topicoConcluido) {
          const { disciplinaId, topicoId } = efeitos.topicoConcluido;
          await useDisciplinasStore.getState().updateTopico(disciplinaId, topicoId, { concluido: false });
        }
        // Revisões que já foram feitas ficam
        const feitas = new Set(
          useRevisoesStore.getState().revisoes.filter(r => r.status === 'concluida').map(r => r.id)
        );
        const removerRevisoes = revisoes.filter(r => !feitas.has(r));
        await Promise.all(removerRevisoes.map(deleteRevisao));
        useRevisoesStore.setState(state => ({
          revisoes: state.revisoes.filter(r => !removerRevisoes.includes(r.id)),
        }));

        const salva = await updateMeta(
          id,
          { status: 'pendente', data_conclusao: null, sessao_id: null, efeitos: null },
          'concluida'
        );
        if (!salva) throw new Error('A meta mudou em outro lugar.');
        if (efeitos.trilhaMarcada) marcarNaTrilha(meta, false);

        await aplicar(
          get()
            .metas.filter(m => !(m.id === efeitos.metaExtraId && m.status === 'pendente'))
            .map(m => {
              if (m.id === id) return salva;
              return canceladas.includes(m.id) && m.status === 'cancelada' ? { ...m, status: 'pendente' as const } : m;
            })
        );
        toast.success('Conclusão desfeita.');
      }),
  };
});
