import type { Disciplina, Topico } from '../types';
import { addDaysISO, parseLocalDateISO } from './dateUtils';
import {
    criarAgenda, diaOcupado, isMetaDeEstudo, ocupacaoDaMeta,
    type MetaDiaria, type MinutosPorDia, type NovaMeta,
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
    minutos: number;
}

/** Depois da teoria: exercícios em 1, 5 e 8 dias, revisões em 30 e 60. */
export const DIAS_EXERCICIOS = [1, 5, 8];
export const DIAS_REVISOES = [30, 60];

/** Ordem definida pelo mentor; sem ela em algum assunto, vale o número no título. */
const ordenarAssuntos = (topicos: Topico[]): Topico[] =>
    topicos.every(t => typeof t.ordem === 'number')
        ? [...topicos].sort((a, b) => a.ordem! - b.ordem!)
        : (sortTopicosPorNumero(topicos) as Topico[]);

/**
 * Preenche o tempo que sobra em cada dia com o ciclo, continuando da posição salva.
 *
 * Recebe as metas já replanejadas: elas entram primeiro. Cada assunto pendente ocupa uma etapa só;
 * quem precisa de mais tempo cria uma meta extra ao concluir. Matéria sem assunto pendente é pulada.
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
}): AtividadeCiclo[] {
    const { metas, ciclo, disciplinas, minutosPorDia, limiteTeoria, hoje, ate } = params;
    const agenda = criarAgenda(minutosPorDia, limiteTeoria);
    if (!ciclo?.etapas.length || agenda.maiorCapacidade === 0) return [];

    const naFila = new Set<string | null>();
    for (const meta of metas) {
        if (meta.status === 'cancelada') continue;
        const ocupado = diaOcupado(meta);
        if (ocupado) agenda.ocupar(ocupacaoDaMeta(meta), ocupado);
        if (meta.status === 'pendente' && isMetaDeEstudo(meta.modalidade)) naFila.add(meta.topico_id);
    }
    const pendentes = new Map(
        disciplinas
            .filter(d => d.ativo !== false && !d.is_deck_only)
            .map(d => [d.id, {
                nome: d.nome,
                assuntos: ordenarAssuntos(d.topicos ?? []).filter(t => !t.concluido && t.ativo !== false && !naFila.has(t.id)),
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
        dia = agenda.encaixar({ minutos, modalidade: 'teoria', materia: disciplinaId }, dia);
        if (dia > ate) break;
        atividades.push({ data: dia, etapa, disciplinaId, disciplinaNome: materia.nome, topicoId: topico.id, titulo: topico.titulo, minutos });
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
    modalidade: 'teoria',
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
