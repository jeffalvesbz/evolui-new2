import { create } from 'zustand';
import { toast } from '../components/Sonner';
import { scheduleAutoRevisoes } from '../hooks/useAutoRevisoes';
import type { Disciplina, Revisao, Topico } from '../types';
import {
  deleteRevisao,
  getCiclos,
  getDisciplinas,
  getPlanningConfig,
  getTrilhasPorSemana,
  savePlanningConfig,
  updateTopicoApi,
} from '../services/geminiService';
import {
  PlanejamentoMudou,
  concluirMetasRevisadas,
  createMetas,
  deleteMetasPendentes,
  getCadernos,
  getMetas,
  getMetasDesligadas,
  gravarPlanejamento,
  regravarMetas,
  updateMeta,
  updateStatusMetas,
} from '../services/metasService';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import {
  Cadernos,
  EfeitosConclusao,
  MaterialAssunto,
  MetaDiaria,
  MinutosPorDia,
  ModalidadeMeta,
  NovaMeta,
  Orientacao,
  Pausa,
  SEM_CADERNOS,
  adiarPelaPausa,
  deslocarMetas,
  diasEntre,
  emPausa,
  getSegundaISO,
  isMetaDeEstudo,
  lerChaveOrigem,
  minutosPadrao,
  pausadoDesde,
  replanejarMetas,
  sincronizarComTrilha,
} from '../utils/metasDiarias';
import {
  AtividadeCiclo,
  CicloPlano,
  REPOSICAO_PADRAO,
  Reposicao,
  etapasLigadas,
  lerReposicao,
  metaDesligada,
  metaDoCiclo,
  posicaoDepois,
  preencherComCiclo,
  resumirMudanca,
} from '../utils/motorCiclo';
import { useCiclosStore } from './useCiclosStore';
import { useDisciplinasStore } from './useDisciplinasStore';
import { useEstudosStore } from './useEstudosStore';
import { useEditalStore } from './useEditalStore';
import { useRevisoesStore } from './useRevisoesStore';

/** Usado enquanto o banco não tem a migração do motor: as revisões ficam só na tela delas. */
const INTERVALOS_REVISAO_ANTIGOS = [1, 7, 30, 60];
/** Semanas projetadas na tela, contando a atual. No banco entra só o dia de hoje. */
export const SEMANAS_PROJETADAS = 4;

export interface DadosConclusao {
  minutos: number;
  questoesCertas: number;
  questoesErradas: number;
  /** Obrigatória em metas de estudo. */
  /** 'continua' só registra: nem conclui o assunto, nem cria outra meta. */
  decisao?: 'terminei' | 'mais_tempo' | 'continua';
  minutosExtra?: number;
  /** Assunto escolhido quando a meta da IA não corresponde a um tópico do edital. */
  topico?: { disciplinaId: string; topicoId: string };
}

/** Estudo que não estava na fila. */
export interface EstudoAvulso extends DadosConclusao {
  modalidade: ModalidadeMeta;
  topico: { disciplinaId: string; topicoId: string };
}

/** Atividade que a pessoa acrescenta em um dia da semana. */
export interface NovaAtividade {
  topicoId: string;
  modalidade: ModalidadeMeta;
  minutos: number;
  data: string;
}

interface MetasStore {
  studyPlanId: string | null;
  hoje: string;
  metas: MetaDiaria[];
  /** Próximas atividades do ciclo, depois de hoje. Ainda não são metas. */
  proximas: AtividadeCiclo[];
  ciclo: CicloPlano | null;
  /** Cópia lida com o plano; as outras stores podem estar em outro edital. */
  disciplinas: Disciplina[];
  /** O banco já tem a migração do motor do ciclo. */
  motorAtivo: boolean;
  /** O que o último replanejamento mudou, em uma frase. */
  aviso: string | null;
  /** Dica e link do mentor, por chave_origem da meta. */
  orientacoes: Record<string, Orientacao>;
  cadernos: Cadernos;
  /** Dicas e links das semanas do mentor, por assunto. */
  materiais: Record<string, MaterialAssunto>;
  reposicao: Reposicao;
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
  /** Vale para os assuntos terminados daqui para a frente. */
  salvarReposicao: (dias: Partial<Reposicao>) => Promise<boolean>;
  /** Sem `fim`, o plano para até a pessoa retomar; nesse caso a pausa começa hoje. */
  pausar: (inicio: string, fim: string | null) => Promise<boolean>;
  /** Encerra a pausa atual ou cancela a que está marcada. */
  retomar: () => Promise<boolean>;
  /** Com `data`, a meta fica presa naquele dia. */
  editarMeta: (id: string, updates: { modalidade: ModalidadeMeta; minutos: number; data?: string }) => Promise<boolean>;
  /** Leva metas e atividades do ciclo para um dia, onde ficam presas. */
  mover: (ids: string[], atividades: AtividadeCiclo[], data: string) => Promise<boolean>;
  /** A meta volta a se ajustar sozinha. */
  soltar: (id: string) => Promise<boolean>;
  acrescentar: (atividade: NovaAtividade) => Promise<boolean>;
  tirar: (id: string) => Promise<boolean>;
  /** Zera os atrasos: o que ficou para trás passa a valer a partir do dia em que está agora. */
  reorganizar: () => Promise<boolean>;
  marcarEstudados: (topicoIds: string[]) => Promise<boolean>;
  /** Assuntos voltam a ficar por estudar. Com `porNaFila`, os de matéria fora do ciclo já entram na fila. */
  reverAssuntos: (topicoIds: string[], porNaFila: boolean) => Promise<boolean>;
  alterarMateria: (id: string, updates: Partial<Disciplina>) => Promise<boolean>;
  alterarAssunto: (disciplinaId: string, id: string, updates: Partial<Topico>) => Promise<boolean>;
  /** Grava a ordem em que os assuntos da matéria entram na fila. */
  reordenarAssuntos: (disciplinaId: string, ids: string[]) => Promise<boolean>;
  recomecar: () => Promise<boolean>;
  concluirMeta: (id: string, dados: DadosConclusao) => Promise<boolean>;
  desfazerConclusao: (id: string) => Promise<boolean>;
  registrarEstudo: (estudo: EstudoAvulso) => Promise<boolean>;
  /** Traz para hoje metas de outro dia e atividades que o ciclo ainda ia colocar na fila. */
  adiantar: (ids: string[], atividades: AtividadeCiclo[]) => Promise<boolean>;
  /** Marca uma revisão e, com o motor ligado, já a coloca nas atividades do dia. */
  marcarRevisao: (revisao: { disciplinaId: string; topicoId: string; conteudo: string; data: string }) => Promise<boolean>;
  /** Leva a revisão e a atividade dela para outro dia. */
  mudarRevisao: (id: string, data: string) => Promise<boolean>;
  excluirRevisao: (id: string) => Promise<boolean>;
  /** Uma revisão que nasceu fora do plano entra nas atividades de hoje. */
  porRevisaoNaFila: (revisao: Revisao) => Promise<boolean>;
  dispensarAviso: () => void;
}

/** Marca ou desmarca o item na trilha, só se ele ainda estiver lá. */
const marcarNaTrilha = (meta: MetaDiaria, concluido: boolean) => {
  if (meta.origem !== 'trilha' || !meta.chave_origem) return;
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
  if (meta.origem !== 'trilha' || !meta.chave_origem) return false;
  const prefixo = meta.chave_origem.slice(0, meta.chave_origem.lastIndexOf('|') + 1);
  return !metas.some(m => m.id !== meta.id && m.status === 'pendente' && m.chave_origem?.startsWith(prefixo));
};

export const useMetasStore = create<MetasStore>((set, get) => {
  // Uma carga mais antiga não pode sobrescrever o resultado de uma ação mais nova.
  let versao = 0;

  /** Replaneja, completa hoje com o ciclo, atualiza a tela e grava só o que mudou. */
  const aplicar = async (metas: MetaDiaria[]) => {
    const hoje = getSaoPauloDateISO();
    const { studyPlanId, pausas, minutosPorDia, limiteTeoria, ciclo, disciplinas } = get();
    // Com o plano pausado, nada muda de lugar até retomar
    if (!studyPlanId || pausadoDesde(pausas)) {
      set({ hoje, metas, proximas: [], precisaHoras: false });
      return;
    }
    const { metas: replanejadas, precisaHoras } = replanejarMetas(metas, minutosPorDia, hoje, limiteTeoria, pausas);
    const atividades = preencherComCiclo({
      metas: replanejadas, ciclo, disciplinas, minutosPorDia, limiteTeoria, hoje, pausas,
      ate: addDaysISO(getSegundaISO(hoje), SEMANAS_PROJETADAS * 7 - 1),
    });
    const deHoje = atividades.filter(a => a.data === hoje);
    const proximas = atividades.filter(a => a.data > hoje);
    const novas = deHoje.map((a, i) => metaDoCiclo(a, studyPlanId, i));
    const para = ciclo ? posicaoDepois(ciclo, deHoje) : 0;
    const aviso = resumirMudanca(metas, replanejadas, hoje);
    set({
      hoje,
      precisaHoras,
      proximas,
      metas: [...replanejadas, ...novas],
      ciclo: ciclo && { ...ciclo, posicao: para },
      ...(aviso ? { aviso } : {}),
    });

    try {
      await gravarPlanejamento(
        studyPlanId,
        replanejadas.filter((meta, i) => meta !== metas[i]),
        novas,
        ciclo && novas.length ? { id: ciclo.id, de: ciclo.posicao, para } : null
      );
    } catch (error) {
      // Nada foi gravado: tira da tela as metas que não chegaram ao banco
      if (get().studyPlanId === studyPlanId) set({ metas: replanejadas, ciclo, proximas: [] });
      if (error instanceof PlanejamentoMudou) {
        window.setTimeout(() => get().carregar(studyPlanId), 300);
        return;
      }
      console.error('Falha ao gravar o replanejamento:', error);
      toast.error('O replanejamento não foi salvo. Ele será refeito na próxima abertura.');
    }
  };

  /** Relê antes de gravar para não perder o resto da configuração. */
  const salvarConfig = async (mudancas: { minutosPorDia?: MinutosPorDia; limiteTeoria?: number | null; pausas?: Pausa[]; reposicao?: Reposicao }) => {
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
    set({ ocupado: true, loading: false, aviso: null });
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

  /** Mantém a cópia dos assuntos em dia, para o ciclo não repetir o que já foi feito. */
  const marcarAssunto = (topicoId: string, concluido: boolean) =>
    set(state => ({
      disciplinas: state.disciplinas.map(d => ({
        ...d,
        topicos: d.topicos?.map(t => (t.id === topicoId ? { ...t, concluido } : t)),
      })),
    }));

  /** Registra a sessão, conclui a meta e aplica os efeitos. */
  const concluir = async (id: string, dados: DadosConclusao) => {
    const { metas, studyPlanId, motorAtivo, reposicao: { questoes: diasQuestoes, revisoes: diasRevisoes } } = get();
    const meta = metas.find(m => m.id === id);
    if (!meta || !studyPlanId || meta.status !== 'pendente') throw new Error('Meta não está pendente.');

    const estudo = isMetaDeEstudo(meta.modalidade);
    if (estudo && !dados.decisao) throw new Error('Escolha se terminou o assunto.');

    const topicoId = meta.topico_id ?? dados.topico?.topicoId;
    const disciplinaId = meta.disciplina_id ?? dados.topico?.disciplinaId;
    if (!topicoId) throw new Error('Escolha o assunto do edital.');
    const encontrado = useDisciplinasStore.getState().findTopicById(topicoId);
    // Sem a etapa de estudo, o ciclo segue pelas questões ou revisões: feita a primeira, o assunto sai da vez
    const terminou = estudo ? dados.decisao === 'terminei' : meta.origem === 'ciclo';
    const ligadas = encontrado ? etapasLigadas(encontrado.disciplina, encontrado.topico) : [];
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
            ...(motorAtivo ? { presa: false, revisao_id: null } : {}),
          },
        ]);
        proximas = [...proximas, ...criadas];
      });
    }
    if (meta.revisao_id) {
      await tentar('dar baixa na revisão', async () => {
        await useRevisoesStore.getState().updateRevisao(meta.revisao_id!, { status: 'concluida', data_conclusao: new Date().toISOString() });
        efeitos.revisaoConcluida = true;
      });
    }
    if (terminou && encontrado) {
      if (efeitos.topicoConcluido) {
        await tentar('marcar o assunto como concluído', () =>
          useDisciplinasStore.getState().updateTopico(encontrado.disciplina.id, topicoId, { concluido: true })
        );
      }
      // Fora do bloco acima de propósito: mesmo sem gravar a marca, o ciclo de hoje não repete o assunto
      marcarAssunto(topicoId, true);

      const jaAgendado = metas.some(m => m.origem === 'reposicao' && m.status === 'pendente' && m.topico_id === topicoId);
      const antes = new Set(useRevisoesStore.getState().revisoes.map(r => r.id));
      if (ligadas.includes('revisao')) await tentar('agendar as revisões', async () => {
        await scheduleAutoRevisoes({
          disciplinaId: encontrado.disciplina.id,
          disciplinaNome: encontrado.disciplina.nome,
          topicoId,
          topicoNome: encontrado.topico.titulo,
          // Meio-dia em Brasília: à noite, a data em UTC já é a do dia seguinte
          referencia: `${hoje}T12:00:00-03:00`,
          intervals: motorAtivo ? diasRevisoes : INTERVALOS_REVISAO_ANTIGOS,
        });
      });
      const criadas = useRevisoesStore.getState().revisoes.filter(r => r.topico_id === topicoId && !antes.has(r.id));
      if (criadas.length) efeitos.revisoesCriadas = criadas.map(r => r.id);

      if (motorAtivo && !jaAgendado) {
        await tentar('pôr exercícios e revisões na fila', async () => {
          const reposicao = (data: string, modalidade: ModalidadeMeta, revisaoId: string | null): NovaMeta & { id: string } => ({
            id: crypto.randomUUID(),
            study_plan_id: studyPlanId,
            disciplina_id: encontrado.disciplina.id,
            topico_id: topicoId,
            disciplina_nome: encontrado.disciplina.nome,
            titulo: encontrado.topico.titulo,
            modalidade,
            minutos: minutosPadrao(modalidade),
            data_original: data,
            data_planejada: data,
            ordem: 0,
            status: 'pendente',
            origem: 'reposicao',
            presa: false,
            revisao_id: revisaoId,
            chave_origem: null,
            data_conclusao: null,
            sessao_id: null,
            efeitos: null,
          });
          const naFila = await createMetas([
            // A primeira vez de exercícios pode ter sido esta mesma
            ...(ligadas.includes('questao') ? diasQuestoes.slice(meta.modalidade === 'questao' ? 1 : 0) : []).map(dias => reposicao(addDaysISO(hoje, dias), 'questao', null)),
            ...criadas.map(r => reposicao(r.data_prevista.slice(0, 10), 'revisao', r.id)),
          ]);
          efeitos.reposicoes = naFila.map(m => m.id);
          proximas = [...proximas, ...naFila];
        });
      }
    }
    if (efeitos.revisaoConcluida || efeitos.revisoesCriadas || efeitos.reposicoes) {
      await tentar('registrar o que desfazer', async () => {
        const salva = await updateMeta(id, { efeitos }, 'concluida');
        if (salva) proximas = proximas.map(m => (m.id === id ? salva : m));
      });
    }

    await aplicar(proximas);
    if (falhas.length) toast.warning(`Atividade concluída, mas não foi possível ${falhas.join(' e ')}.`);
    else toast.success('Atividade concluída!');
  };

  const trocar = (metas: MetaDiaria[], novas: MetaDiaria[]) => {
    const porId = new Map(novas.map(m => [m.id, m]));
    return metas.map(m => porId.get(m.id) ?? m);
  };

  /** Cancela metas de etapas desligadas, de um jeito que dá para trazer de volta. As do ciclo voltam pela vez delas. */
  const tirarDaFila = async (metas: MetaDiaria[]): Promise<MetaDiaria[]> => {
    const efeitos: EfeitosConclusao = { desligada: true };
    const doCiclo = metas.filter(m => m.origem === 'ciclo');
    const outras = metas.filter(m => m.origem !== 'ciclo');
    await deleteMetasPendentes(doCiclo.map(m => m.id));
    await updateStatusMetas(outras.map(m => m.id), 'pendente', { status: 'cancelada', efeitos });
    return metas.map(m => ({ ...m, status: 'cancelada' as const, efeitos }));
  };

  /** Depois de mexer em matérias ou assuntos: tira da fila o que não vale mais e devolve o que voltou a valer. */
  const reconciliar = async (topicoIds: string[]) => {
    const { studyPlanId, metas } = get();
    if (!studyPlanId) return;
    const { disciplinas } = useDisciplinasStore.getState();
    set({ disciplinas });
    const alvo = new Set(topicoIds);
    const concluidos = new Set(disciplinas.flatMap(d => d.topicos.filter(t => t.concluido).map(t => t.id)));
    const fora = (m: MetaDiaria) =>
      metaDesligada(m, disciplinas) || (isMetaDeEstudo(m.modalidade) && concluidos.has(m.topico_id ?? ''));

    const sair = metas.filter(m => m.status === 'pendente' && alvo.has(m.topico_id ?? '') && fora(m));
    const voltar = (await getMetasDesligadas(studyPlanId, topicoIds)).filter(m => !fora(m));
    const canceladas = await tirarDaFila(sair);
    await updateStatusMetas(voltar.map(m => m.id), 'cancelada', { status: 'pendente', efeitos: null });
    const devolvidas = voltar.map(m => ({ ...m, status: 'pendente' as const, efeitos: null }));
    const jaNaTela = new Set(metas.map(m => m.id));
    await aplicar([...trocar(metas, [...canceladas, ...devolvidas]), ...devolvidas.filter(m => !jaNaTela.has(m.id))]);
  };

  /** Grava as metas no dia escolhido e só depois ajusta o resto em volta delas. */
  const prender = async (ids: string[], atividades: AtividadeCiclo[], data: string) => {
    const { studyPlanId, metas, ciclo, proximas, pausas } = get();
    if (!studyPlanId) return;
    if (data < getSaoPauloDateISO() || emPausa(pausas, data)) throw new Error('Dia indisponível.');
    const escolhidas = new Set(ids);
    const presas = metas
      .filter(m => escolhidas.has(m.id) && m.status === 'pendente')
      .map(m => ({ ...m, data_planejada: data, presa: true }));
    const novas = atividades.map((a, i) => ({ ...metaDoCiclo(a, studyPlanId, i), data_planejada: data, presa: true }));
    // O ciclo só anda pelas etapas seguidas: as que ficaram no meio não perdem a vez
    const primeiraDeFora = proximas.findIndex(a => !atividades.includes(a));
    const seguidas = primeiraDeFora < 0 ? proximas : proximas.slice(0, primeiraDeFora);
    const para = ciclo ? posicaoDepois(ciclo, seguidas) : 0;
    await gravarPlanejamento(
      studyPlanId, presas, novas, ciclo && seguidas.length ? { id: ciclo.id, de: ciclo.posicao, para } : null
    );
    set({ ciclo: ciclo && { ...ciclo, posicao: para } });
    await aplicar([...trocar(metas, presas), ...novas]);
  };

  /** Cria a atividade de uma revisão. Sem o motor, a tabela ainda não sabe ligar uma à outra. */
  const criarMetaDaRevisao = async (revisao: Pick<Revisao, 'id' | 'topico_id'>, data: string) => {
    const { studyPlanId, motorAtivo } = get();
    if (!motorAtivo || !studyPlanId || studyPlanId !== useEditalStore.getState().editalAtivo?.id) return;
    const encontrado = useDisciplinasStore.getState().findTopicById(revisao.topico_id);
    if (!encontrado) return;
    const criadas = await createMetas([
      { ...metaExtra(encontrado.disciplina, encontrado.topico, { modalidade: 'revisao', minutos: minutosPadrao('revisao'), data }, true), revisao_id: revisao.id },
    ]);
    await aplicar([...get().metas, ...criadas]);
  };

  /** A configuração vai antes das metas: repetir a mudança de datas moveria tudo em dobro. */
  const mudarPausas = async (pausas: Pausa[], movidas: MetaDiaria[], metas: MetaDiaria[]) => {
    const { pausas: antes } = get();
    await salvarConfig({ pausas });
    try {
      await regravarMetas(movidas);
    } catch (error) {
      await salvarConfig({ pausas: antes });
      throw error;
    }
    await aplicar(trocar(metas, movidas));
  };

  const metaExtra = (disciplina: Disciplina, topico: Topico, dados: Omit<NovaAtividade, 'topicoId'>, presa: boolean): NovaMeta => ({
    study_plan_id: get().studyPlanId!,
    disciplina_id: disciplina.id,
    topico_id: topico.id,
    disciplina_nome: disciplina.nome,
    titulo: topico.titulo,
    modalidade: dados.modalidade,
    minutos: dados.minutos,
    data_original: dados.data,
    data_planejada: dados.data,
    ordem: 0,
    status: 'pendente',
    origem: 'extra',
    chave_origem: null,
    data_conclusao: null,
    sessao_id: null,
    efeitos: null,
    ...(get().motorAtivo ? { presa, revisao_id: null } : {}),
  });

  return {
    studyPlanId: null,
    hoje: getSaoPauloDateISO(),
    metas: [],
    proximas: [],
    ciclo: null,
    disciplinas: [],
    motorAtivo: false,
    aviso: null,
    orientacoes: {},
    cadernos: SEM_CADERNOS,
    materiais: {},
    reposicao: REPOSICAO_PADRAO,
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
        ...(trocouPlano ? { metas: [], proximas: [], ciclo: null, disciplinas: [], motorAtivo: false, aviso: null, minutosPorDia: null, limiteTeoria: null, pausas: [], materiais: {}, reposicao: REPOSICAO_PADRAO, precisaHoras: false } : {}),
      });

      try {
        const hoje = getSaoPauloDateISO();
        // Lê direto do banco: as stores podem ainda ter dados de outro edital
        const [trilha, disciplinas, config, ciclos, cadernos] = await Promise.all([
          getTrilhasPorSemana(studyPlanId),
          getDisciplinas(studyPlanId),
          getPlanningConfig(studyPlanId),
          getCiclos(studyPlanId),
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
        const existentes = await getMetas(studyPlanId, segunda);
        if (!atual()) return;

        const { novas, removerIds, concluirIds, orientacoes, materiais } = sincronizarComTrilha({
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
          metas = await getMetas(studyPlanId, segunda);
          if (!atual()) return;
        }
        metas = await concluirMetasRevisadas(metas);
        if (!atual()) return;
        // Atividade nova do mentor em uma etapa que a pessoa desligou. O que ela mesma acrescentou fica
        const desligadas = metas.filter(m => m.status === 'pendente' && m.origem !== 'extra' && metaDesligada(m, disciplinas));
        if (desligadas.length) metas = trocar(metas, await tirarDaFila(desligadas));
        if (!atual()) return;

        const cicloAtivo = ciclos.find(c => c.id === useCiclosStore.getState().cicloAtivoId) ?? ciclos[0];
        const ciclo =
          cicloAtivo?.posicao === undefined
            ? null
            : {
                id: cicloAtivo.id,
                posicao: cicloAtivo.posicao,
                etapas: cicloAtivo.sessoes.map(s => ({
                  disciplinaId: s.disciplina_id,
                  minutos: Math.max(1, Math.round(s.tempo_previsto / 60)),
                })),
              };
        set({ disciplinas, ciclo, motorAtivo: !!ciclo || disciplinas.some(d => d.ativo !== undefined) || metas.some(m => m.presa !== undefined) });
        set({ minutosPorDia: config?.minutosPorDia ?? null, limiteTeoria: config?.limiteTeoria ?? null, pausas, orientacoes, cadernos, materiais, reposicao: lerReposicao(config?.reposicao) });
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

    salvarReposicao: (dias) =>
      executar('Não foi possível salvar os dias.', () => salvarConfig({ reposicao: { ...get().reposicao, ...dias } })),

    pausar: (inicio, fim) =>
      executar('Não foi possível pausar o plano.', async () => {
        const { pausas, studyPlanId } = get();
        const hoje = getSaoPauloDateISO();
        if (!studyPlanId || pausas.some(p => !p.fim || p.fim > hoje)) return;
        if (inicio < hoje || (fim ? fim <= inicio : inicio !== hoje)) throw new Error('Período inválido.');
        // Sem dia de volta, nada anda agora: as metas mudam de dia ao retomar
        const metas = fim ? await getMetas(studyPlanId, getSegundaISO(hoje)) : get().metas;
        await mudarPausas([...pausas, { inicio, fim }], fim ? adiarPelaPausa(metas, inicio, fim) : [], metas);
        toast.success(inicio === hoje ? 'Plano pausado.' : 'Pausa marcada.');
      }),

    retomar: () =>
      executar('Não foi possível retomar o plano. Tente de novo.', async () => {
        const { pausas, studyPlanId } = get();
        const hoje = getSaoPauloDateISO();
        const pausa = pausas.find(p => !p.fim) ?? pausas.find(p => p.fim! > hoje);
        if (!pausa || !studyPlanId) return;
        const volta = pausa.inicio > hoje ? pausa.inicio : hoje;
        const metas = await getMetas(studyPlanId, getSegundaISO(pausa.inicio < hoje ? pausa.inicio : hoje));
        const movidas = pausa.fim
          ? deslocarMetas(metas, pausa.fim, -diasEntre(volta, pausa.fim))
          : adiarPelaPausa(metas, pausa.inicio, hoje);
        await mudarPausas(
          volta === pausa.inicio ? pausas.filter(p => p !== pausa) : pausas.map(p => (p === pausa ? { ...p, fim: volta } : p)),
          movidas,
          metas
        );
        toast.success(pausa.inicio > hoje ? 'Pausa cancelada.' : 'Plano retomado.');
      }),

    editarMeta: (id, { data, ...updates }) =>
      executar('Não foi possível alterar a atividade.', async () => {
        const salva = await updateMeta(id, { ...updates, ...(data ? { data_planejada: data, presa: true } : {}) });
        if (!salva) throw new Error('A meta não está mais pendente.');
        await aplicar(trocar(get().metas, [salva]));
      }),

    mover: (ids, atividades, data) =>
      executar('Não foi possível mudar de dia. Tente de novo.', () => prender(ids, atividades, data)),

    soltar: (id) =>
      executar('Não foi possível soltar a atividade. Tente de novo.', async () => {
        const salva = await updateMeta(id, { presa: false });
        if (!salva) throw new Error('A meta não está mais pendente.');
        await aplicar(trocar(get().metas, [salva]));
      }),

    acrescentar: ({ topicoId, ...dados }) =>
      executar('Não foi possível acrescentar a atividade.', async () => {
        const encontrado = useDisciplinasStore.getState().findTopicById(topicoId);
        if (!encontrado || !get().studyPlanId) throw new Error('Escolha o assunto do edital.');
        const criadas = await createMetas([metaExtra(encontrado.disciplina, encontrado.topico, dados, true)]);
        await aplicar([...get().metas, ...criadas]);
        toast.success('Atividade acrescentada.');
      }),

    tirar: (id) =>
      executar('Não foi possível tirar a atividade. Tente de novo.', async () => {
        const { metas } = get();
        const meta = metas.find(m => m.id === id);
        if (!meta || meta.status !== 'pendente') throw new Error('A meta não está mais pendente.');
        if (meta.origem === 'trilha') {
          // Fica guardada como cancelada: apagada, a trilha a criaria de novo na próxima abertura
          const salva = await updateMeta(id, { status: 'cancelada', efeitos: { removida: true } });
          if (!salva) throw new Error('A meta não está mais pendente.');
          await aplicar(trocar(metas, [salva]));
        } else {
          await deleteMetasPendentes([id]);
          await aplicar(metas.filter(m => m.id !== id));
        }
        toast.success('Atividade tirada do plano.');
      }),

    reorganizar: () =>
      executar('Não foi possível reorganizar. Tente de novo.', async () => {
        const { studyPlanId, minutosPorDia, limiteTeoria, pausas, motorAtivo } = get();
        if (!studyPlanId) return;
        const hoje = getSaoPauloDateISO();
        // Lidas de novo porque a gravação precisa da linha inteira
        const metas = await getMetas(studyPlanId, getSegundaISO(hoje));
        const soltas = metas.map(m => (m.status === 'pendente' && m.presa ? { ...m, presa: false } : m));
        const { metas: replanejadas } = replanejarMetas(soltas, minutosPorDia, hoje, limiteTeoria, pausas);
        const novas = replanejadas.map(m =>
          m.status === 'pendente' && m.data_original < hoje ? { ...m, data_original: m.data_planejada } : m
        );
        const mudaram = novas.filter((m, i) => m !== metas[i]);
        await regravarMetas(motorAtivo ? mudaram : mudaram.map(({ presa, ...m }) => m));
        await aplicar(novas);
        toast.success('Atrasos reorganizados.');
      }),

    marcarEstudados: (topicoIds) =>
      executar('Não foi possível marcar os assuntos. Tente de novo.', async () => {
        await useDisciplinasStore.getState().marcarTopicos(topicoIds, true);
        await reconciliar(topicoIds);
      }),

    reverAssuntos: (topicoIds, porNaFila) =>
      executar('Não foi possível trazer os assuntos de volta. Tente de novo.', async () => {
        await useDisciplinasStore.getState().marcarTopicos(topicoIds, false);
        await reconciliar(topicoIds);
        if (!porNaFila) return;
        // Matéria fora do ciclo não tem vez para voltar: o assunto entra direto na fila
        const { metas, ciclo } = get();
        const hoje = getSaoPauloDateISO();
        const naFila = new Set(metas.filter(m => m.status === 'pendente' && isMetaDeEstudo(m.modalidade)).map(m => m.topico_id));
        const soltos = topicoIds.flatMap(id => {
          const encontrado = useDisciplinasStore.getState().findTopicById(id);
          if (!encontrado || naFila.has(id) || ciclo?.etapas.some(e => e.disciplinaId === encontrado.disciplina.id)) return [];
          const [modalidade] = etapasLigadas(encontrado.disciplina, encontrado.topico);
          if (!modalidade) return [];
          return [metaExtra(encontrado.disciplina, encontrado.topico, { modalidade, minutos: minutosPadrao(modalidade), data: hoje }, false)];
        });
        if (soltos.length) await aplicar([...get().metas, ...(await createMetas(soltos))]);
      }),

    alterarMateria: (id, updates) =>
      executar('Não foi possível alterar a matéria. Tente de novo.', async () => {
        await useDisciplinasStore.getState().updateDisciplina(id, updates);
        const materia = useDisciplinasStore.getState().disciplinas.find(d => d.id === id);
        await reconciliar(materia?.topicos.map(t => t.id) ?? []);
      }),

    alterarAssunto: (disciplinaId, id, updates) =>
      executar('Não foi possível alterar o assunto. Tente de novo.', async () => {
        await useDisciplinasStore.getState().updateTopico(disciplinaId, id, updates);
        await reconciliar([id]);
      }),

    reordenarAssuntos: (disciplinaId, ids) =>
      executar('Não foi possível mudar a ordem. Tente de novo.', async () => {
        const naOrdem = (disciplina: Disciplina): Disciplina =>
          disciplina.id !== disciplinaId ? disciplina : { ...disciplina, topicos: disciplina.topicos.map(t => ({ ...t, ordem: ids.indexOf(t.id) + 1 })) };
        const { disciplinas } = useDisciplinasStore.getState();
        const antes = new Map(disciplinas.find(d => d.id === disciplinaId)?.topicos.map(t => [t.id, t.ordem]));
        await Promise.all(ids.flatMap((id, i) => (antes.get(id) === i + 1 ? [] : [updateTopicoApi(id, { ordem: i + 1 })])));
        const novas = disciplinas.map(naOrdem);
        useDisciplinasStore.setState({ disciplinas: novas });
        set({ disciplinas: novas });
        await aplicar(get().metas);
      }),

    recomecar: async () => {
      const { studyPlanId } = get();
      const ok = await executar('Não foi possível recomeçar. Tente de novo.', async () => {
        const { metas, ciclo } = get();
        if (!studyPlanId) throw new Error('Nenhum plano de estudo ativo.');
        const hoje = getSaoPauloDateISO();
        const disciplinas = useDisciplinasStore.getState();
        // Uma falha no meio só deixa parte por fazer: repetir termina o serviço
        const saem = metas.filter(m => m.status === 'pendente' && m.origem !== 'trilha');
        await deleteMetasPendentes(saem.map(m => m.id));
        const revisoes = saem.flatMap(m => (m.revisao_id ? [m.revisao_id] : []));
        await Promise.all(revisoes.map(deleteRevisao));
        useRevisoesStore.setState(state => ({ revisoes: state.revisoes.filter(r => !revisoes.includes(r.id)) }));
        const voltam = metas.filter(
          m => m.status === 'cancelada' && m.origem === 'trilha' && m.data_original >= hoje && !m.efeitos?.removida
            && !metaDesligada(m, disciplinas.disciplinas)
        );
        await updateStatusMetas(voltam.map(m => m.id), 'cancelada', { status: 'pendente', efeitos: null });
        const feitos = disciplinas.disciplinas.filter(d => !d.is_deck_only).flatMap(d => d.topicos.filter(t => t.concluido).map(t => t.id));
        if (feitos.length) await disciplinas.marcarTopicos(feitos, false);
        if (ciclo) await useCiclosStore.getState().updateCiclo(ciclo.id, { posicao: 0 });
      });
      if (ok && studyPlanId) {
        await get().carregar(studyPlanId);
        toast.success('Plano recomeçado.');
      }
      return ok;
    },

    concluirMeta: (id, dados) => executar('Não foi possível concluir a meta.', () => concluir(id, dados)),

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
        const aApagar = [...(efeitos.metaExtraId ? [efeitos.metaExtraId] : []), ...(efeitos.reposicoes ?? [])];
        await deleteMetasPendentes(aApagar);
        if (efeitos.revisaoConcluida && meta.revisao_id) {
          await useRevisoesStore.getState().updateRevisao(meta.revisao_id, { status: 'pendente', data_conclusao: null as any });
        }
        if (efeitos.topicoConcluido) {
          const { disciplinaId, topicoId } = efeitos.topicoConcluido;
          await useDisciplinasStore.getState().updateTopico(disciplinaId, topicoId, { concluido: false });
          marcarAssunto(topicoId, false);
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
            .metas.filter(m => !(aApagar.includes(m.id) && m.status === 'pendente'))
            .map(m => {
              if (m.id === id) return salva;
              return canceladas.includes(m.id) && m.status === 'cancelada' ? { ...m, status: 'pendente' as const } : m;
            })
        );
        toast.success('Conclusão desfeita.');
      }),

    registrarEstudo: ({ modalidade, ...dados }) =>
      executar('Não foi possível registrar o estudo.', async () => {
        const { studyPlanId } = get();
        const encontrado = useDisciplinasStore.getState().findTopicById(dados.topico.topicoId);
        if (!studyPlanId || !encontrado) throw new Error('Escolha o assunto do edital.');
        const hoje = getSaoPauloDateISO();
        const [meta] = await createMetas([metaExtra(encontrado.disciplina, encontrado.topico, { modalidade, minutos: dados.minutos, data: hoje }, false)]);
        set(state => ({ metas: [...state.metas, meta] }));
        try {
          await concluir(meta.id, dados);
        } catch (error) {
          set(state => ({ metas: state.metas.filter(m => m.id !== meta.id) }));
          await deleteMetasPendentes([meta.id]);
          throw error;
        }
      }),

    marcarRevisao: ({ disciplinaId, topicoId, conteudo, data }) =>
      executar('Não foi possível marcar a revisão.', async () => {
        const revisao = await useRevisoesStore.getState().addRevisao({
          topico_id: topicoId, disciplinaId, conteudo, data_prevista: data, status: 'pendente', origem: 'manual', dificuldade: 'médio',
        });
        await criarMetaDaRevisao(revisao, data);
      }),

    mudarRevisao: (id, data) =>
      executar('Não foi possível mudar o dia da revisão.', async () => {
        await useRevisoesStore.getState().updateRevisao(id, { data_prevista: data, status: 'pendente' });
        const meta = get().metas.find(m => m.revisao_id === id && m.status === 'pendente');
        if (!meta) return;
        const salva = await updateMeta(meta.id, { data_planejada: data, presa: true });
        if (salva) await aplicar(trocar(get().metas, [salva]));
      }),

    excluirRevisao: (id) =>
      executar('Não foi possível excluir a revisão.', async () => {
        await useRevisoesStore.getState().removeRevisao(id);
        const { metas } = get();
        if (metas.some(m => m.revisao_id === id && m.status === 'pendente')) {
          await aplicar(metas.filter(m => m.revisao_id !== id || m.status !== 'pendente'));
        }
      }),

    porRevisaoNaFila: (revisao) =>
      executar('Não foi possível começar a revisão.', () => criarMetaDaRevisao(revisao, getSaoPauloDateISO())),

    adiantar: (ids, atividades) =>
      executar('Não foi possível adiantar. Tente de novo.', async () => {
        await prender(ids, atividades, getSaoPauloDateISO());
        toast.success('Atividades trazidas para hoje.');
      }),

    dispensarAviso: () => set({ aviso: null }),
  };
});
