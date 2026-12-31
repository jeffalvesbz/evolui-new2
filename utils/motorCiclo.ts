import type { Disciplina, EtapaEstudo, Topico } from '../types';
import { addDaysISO, parseLocalDateISO } from './dateUtils';
import {
    criarAgenda, diaOcupado, isMetaDeEstudo, ocupacaoDaMeta,
    type MetaDiaria, type MinutosPorDia, type ModalidadeMeta, type NovaMeta, type Pausa,
} from './metasDiarias';
import { sortTopicosPorNumero } from './sortTopicos';

export interface CicloPlano {
    id: string;
    etapas: { disciplinaId: string; minutos: number }[];
    /** Índice da próxima etapa a entrar na fila. */
    posicao: number;
}

/** Uma etapa do ciclo já com dia e assunto. */
export interface AtividadeCiclo {
    data: string;
    /** Índice da etapa no ciclo. */
    etapa: number;
    disciplinaId: string;
    disciplinaNome: string;
    topicoId: string;
    titulo: string;
    modalidade: EtapaEstudo;
    minutos: number;
}

/** Na ordem em que acontecem. */
export const ETAPAS: EtapaEstudo[] = ['teoria', 'questao', 'revisao'];

const ETAPA_DA_MODALIDADE: Record<ModalidadeMeta, EtapaEstudo> = {
    teoria: 'teoria', lei_seca: 'teoria', questao: 'questao', redacao: 'questao', revisao: 'revisao',
};

/** Etapas que valem para o assunto (ou para a matéria, sem `topico`). Vazio = fora do plano. */
export const etapasLigadas = (
    disciplina: Pick<Disciplina, 'ativo' | 'etapas'>,
    topico?: Pick<Topico, 'ativo' | 'etapas'>
): EtapaEstudo[] => {
    if (disciplina.ativo === false || topico?.ativo === false) return [];
    const escolhidas = topico?.etapas ?? disciplina.etapas;
    return escolhidas ? ETAPAS.filter(e => escolhidas.includes(e)) : ETAPAS;
};

/** O que gravar quando a pessoa liga ou desliga uma etapa. Igual à matéria (ou completo) volta a seguir o padrão. */
export const alternarEtapa = (ligadas: EtapaEstudo[], etapa: EtapaEstudo, padrao: EtapaEstudo[] = ETAPAS) => {
    const novas = ETAPAS.filter(e => (e === etapa ? !ligadas.includes(e) : ligadas.includes(e)));
    if (novas.length === 0) return { ativo: false };
    return { ativo: true, etapas: novas.join() === padrao.join() ? null : novas };
};

/** A etapa da meta foi desligada, na matéria ou no assunto. */
export const metaDesligada = (meta: MetaDiaria, disciplinas: Disciplina[]): boolean => {
    const disciplina = disciplinas.find(d => d.topicos?.some(t => t.id === meta.topico_id));
    const topico = disciplina?.topicos.find(t => t.id === meta.topico_id);
    if (!disciplina || !topico) return false;
    return !etapasLigadas(disciplina, topico).includes(ETAPA_DA_MODALIDADE[meta.modalidade]);
};

/** Quantos dias depois da teoria vêm as questões e as revisões. */
export interface Reposicao {
    questoes: number[];
    revisoes: number[];
}

export const REPOSICAO_PADRAO: Reposicao = { questoes: [1, 5, 8], revisoes: [30, 60] };
export const MAXIMO_REPOSICOES = 6;

/** "1, 5, 8" vira [1, 5, 8], em ordem e sem repetir. null se algum não for um número de 1 a 365. */
export const lerDias = (texto: string): number[] | null => {
    const dias = texto.split(/[\s,;]+|\be\b/).filter(Boolean).map(Number);
    if (!dias.length || dias.some(d => !Number.isInteger(d) || d < 1 || d > 365)) return null;
    const unicos = [...new Set(dias)].sort((a, b) => a - b);
    return unicos.length > MAXIMO_REPOSICOES ? null : unicos;
};

/** O que está guardado no plano, com o padrão no lugar do que faltar ou não valer. */
export const lerReposicao = (guardada: unknown): Reposicao => {
    const { questoes, revisoes } = (guardada ?? {}) as Partial<Record<keyof Reposicao, unknown>>;
    const ler = (dias: unknown) => (Array.isArray(dias) ? lerDias(dias.join(',')) : null);
    return { questoes: ler(questoes) ?? REPOSICAO_PADRAO.questoes, revisoes: ler(revisoes) ?? REPOSICAO_PADRAO.revisoes };
};

/** Ordem definida pelo mentor; sem ela em algum assunto, vale o número no título. */
export const ordenarAssuntos = (topicos: Topico[]): Topico[] =>
    topicos.every(t => typeof t.ordem === 'number')
        ? [...topicos].sort((a, b) => a.ordem! - b.ordem!)
        : (sortTopicosPorNumero(topicos) as Topico[]);

/**
 * Preenche o tempo que sobra em cada dia com o ciclo, continuando da posição salva.
 *
 * Recebe as metas já replanejadas: elas entram primeiro. Cada assunto pendente ocupa uma etapa só;
 * quem precisa de mais tempo cria uma meta extra ao concluir. Matéria sem assunto pendente é pulada.
 * Com a teoria desligada, o ciclo começa o assunto pela próxima etapa ligada.
 */
export function preencherComCiclo(params: {
    metas: MetaDiaria[];
    ciclo: CicloPlano | null;
    disciplinas: Disciplina[];
    minutosPorDia: MinutosPorDia | null;
    limiteTeoria: number | null;
    hoje: string;
    /** Último dia a preencher. */
    ate: string;
    pausas?: Pausa[];
}): AtividadeCiclo[] {
    const { metas, ciclo, disciplinas, minutosPorDia, limiteTeoria, hoje, ate, pausas } = params;
    const agenda = criarAgenda(minutosPorDia, limiteTeoria, pausas);
    if (!ciclo?.etapas.length || agenda.maiorCapacidade === 0) return [];

    const naFila = new Set<string | null>();
    for (const meta of metas) {
        if (meta.status === 'cancelada') continue;
        const ocupado = diaOcupado(meta);
        if (ocupado) agenda.ocupar(ocupacaoDaMeta(meta), ocupado);
        if (meta.status === 'pendente' && (isMetaDeEstudo(meta.modalidade) || meta.origem === 'ciclo')) naFila.add(meta.topico_id);
    }
    const pendentes = new Map(
        disciplinas
            .filter(d => !d.is_deck_only)
            .map(d => [d.id, {
                nome: d.nome,
                assuntos: ordenarAssuntos(d.topicos ?? []).filter(t => !t.concluido && !naFila.has(t.id))
                    .flatMap(t => {
                        const [modalidade] = etapasLigadas(d, t);
                        return modalidade ? [{ id: t.id, titulo: t.titulo, modalidade }] : [];
                    }),
            }])
    );

    const total = ciclo.etapas.length;
    const atividades: AtividadeCiclo[] = [];
    let dia = hoje;
    let puladas = 0;
    // Uma volta inteira sem achar assunto pendente: o ciclo acabou
    for (let etapa = ciclo.posicao % total; puladas < total; etapa = (etapa + 1) % total) {
        const { disciplinaId, minutos } = ciclo.etapas[etapa];
        const materia = pendentes.get(disciplinaId);
        const topico = materia?.assuntos.shift();
        if (!materia || !topico) {
            puladas++;
            continue;
        }
        puladas = 0;
        dia = agenda.encaixar({ minutos, modalidade: topico.modalidade, materia: disciplinaId }, dia);
        if (dia > ate) break;
        atividades.push({ data: dia, etapa, disciplinaId, disciplinaNome: materia.nome, topicoId: topico.id, titulo: topico.titulo, modalidade: topico.modalidade, minutos });
    }
    return atividades;
}

/** Posição do ciclo depois que `atividades` entraram na fila. */
export const posicaoDepois = (ciclo: CicloPlano, atividades: AtividadeCiclo[]): number =>
    atividades.length ? (atividades[atividades.length - 1].etapa + 1) % ciclo.etapas.length : ciclo.posicao;

export const metaDoCiclo = (atividade: AtividadeCiclo, studyPlanId: string, indice: number): NovaMeta & { id: string } => ({
    id: crypto.randomUUID(),
    study_plan_id: studyPlanId,
    disciplina_id: atividade.disciplinaId,
    topico_id: atividade.topicoId,
    disciplina_nome: atividade.disciplinaNome,
    titulo: atividade.titulo,
    modalidade: atividade.modalidade,
    minutos: atividade.minutos,
    data_original: atividade.data,
    data_planejada: atividade.data,
    // Depois do que tem dia marcado, na ordem do ciclo
    ordem: 1000 + indice,
    status: 'pendente',
    origem: 'ciclo',
    presa: false,
    revisao_id: null,
    chave_origem: null,
    data_conclusao: null,
    sessao_id: null,
    efeitos: null,
});

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O que o replanejamento mudou nas metas que já existiam, em uma frase. null = nada a dizer. */
export function resumirMudanca(antes: MetaDiaria[], depois: MetaDiaria[], hoje: string): string | null {
    const anterior = new Map(antes.map(m => [m.id, m.data_planejada]));
    let deTras = 0;
    let vieram = 0;
    const foram: string[] = [];
    for (const { id, status, data_planejada: nova } of depois) {
        const velha = anterior.get(id);
        if (status !== 'pendente' || !velha || velha === nova) continue;
        if (nova === hoje) velha < hoje ? deTras++ : vieram++;
        else if (velha <= hoje) foram.push(nova);
    }
    const partes: string[] = [];
    if (deTras) partes.push(`${contar(deTras, 'atividade que ficou para trás entrou', 'atividades que ficaram para trás entraram')} em hoje`);
    if (vieram) partes.push(`${contar(vieram, 'atividade veio', 'atividades vieram')} para hoje`);
    if (foram.length) {
        const dias = new Set(foram);
        const dia = foram[0];
        const destino = dias.size > 1
            ? 'os próximos dias'
            : dia === addDaysISO(hoje, 1)
                ? 'amanhã'
                : parseLocalDateISO(dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
        partes.push(`${contar(foram.length, 'atividade passou', 'atividades passaram')} para ${destino}`);
    }
    if (!partes.length) return null;
    const ultima = partes.pop();
    return `${partes.length ? `${partes.join(', ')} e ` : ''}${ultima}.`;
}
