import type { Disciplina, SessaoEstudo } from '../types';
import { addDaysISO } from './dateUtils';
import { DIAS, emPausa, getDiaSemana, type MetaDiaria, type MinutosPorDia, type Pausa } from './metasDiarias';
import { etapasLigadas } from './motorCiclo';

/** Tempo de um assunto enquanto a pessoa ainda não terminou assuntos suficientes para ter uma média. */
const MINUTOS_POR_ASSUNTO = 60;
const ASSUNTOS_PARA_MEDIA = 3;
/** Assunto em aberto que já passou do tempo previsto ainda conta um pouco. */
const MINIMO_POR_ASSUNTO = 15;
const DIAS_DE_RITMO = 28;
const DIAS_MINIMOS_DE_RITMO = 14;
/** Acima disso não é um conselho razoável. */
const MAXIMO_POR_DIA = 720;
const LIMITE_DIAS = 5 * 365;

export interface Previsao {
    totalAssuntos: number;
    faltam: number;
    minutosRestantes: number;
    minutosPorAssunto: number;
    /** false = valor padrão, por falta de assuntos terminados com tempo registrado. */
    mediaPropria: boolean;
    /** Minutos por semana usados na conta. */
    ritmoSemanal: number;
    /** true = o que a pessoa estudou de verdade; false = as horas do plano. */
    ritmoReal: boolean;
    planoSemanal: number;
    /** null = passa de cinco anos. */
    termino: string | null;
    terminoPeloPlano: string | null;
    /** Não dá tempo antes da prova. */
    atrasado: boolean;
    /** Minutos por dia que terminam antes da prova; null quando o plano já basta ou não há saída razoável. */
    sugestao: MinutosPorDia | null;
}

export const somarSemana = (minutos: MinutosPorDia): number => DIAS.reduce((total, dia) => total + (minutos[dia] || 0), 0);

const diaDaSessao = (sessao: SessaoEstudo) => (sessao.data_estudo ?? '').split('T')[0];

/** Dia em que o tempo restante acaba, repetindo a semana do plano na proporção do ritmo. */
function calcularTermino(restante: number, minutosPorDia: MinutosPorDia, fator: number, estudadoHoje: number, hoje: string, pausas: Pausa[]): string | null {
    let falta = restante;
    for (let i = 0; i < LIMITE_DIAS; i++) {
        const data = addDaysISO(hoje, i);
        const capacidade = emPausa(pausas, data) ? 0 : (minutosPorDia[getDiaSemana(data)] || 0) * fator;
        falta -= i === 0 ? Math.max(0, capacidade - estudadoHoje) : capacidade;
        // Folga de milésimos por causa das contas com fração
        if (falta <= 0.001) return data;
    }
    return null;
}

/** Aumenta os dias de estudo na mesma proporção. Os dias de folga continuam de folga. */
function sugerirMinutos(restante: number, minutosPorDia: MinutosPorDia, hoje: string, prova: string, pausas: Pausa[]): MinutosPorDia | null {
    let disponivel = 0;
    for (let data = addDaysISO(hoje, 1); data < prova; data = addDaysISO(data, 1)) {
        if (!emPausa(pausas, data)) disponivel += minutosPorDia[getDiaSemana(data)] || 0;
    }
    if (disponivel === 0) return null;
    const fator = restante / disponivel;
    const sugestao = Object.fromEntries(
        DIAS.map(dia => [dia, Math.ceil(((minutosPorDia[dia] || 0) * fator) / 5) * 5])
    ) as MinutosPorDia;
    return DIAS.some(dia => sugestao[dia] > MAXIMO_POR_DIA) ? null : sugestao;
}

type EntradaPrevisao = Parameters<typeof preverTermino>[0];

/** null quando faltam dados: nenhum assunto cadastrado ou nenhum minuto por dia definido. */
export function preverTermino(params: {
    disciplinas: Disciplina[];
    sessoes: SessaoEstudo[];
    metas: MetaDiaria[];
    minutosPorDia: MinutosPorDia | null;
    prova: string | null;
    hoje: string;
    /** Dias de plano pausado não contam no ritmo nem na previsão. */
    pausas?: Pausa[];
}): Previsao | null {
    const { disciplinas, sessoes, metas, minutosPorDia, prova, hoje, pausas = [] } = params;
    const topicos = disciplinas.filter(d => !d.is_deck_only).flatMap(d => (d.topicos ?? []).filter(t => etapasLigadas(d, t).length > 0));
    const planoSemanal = minutosPorDia ? somarSemana(minutosPorDia) : 0;
    if (!minutosPorDia || planoSemanal <= 0 || topicos.length === 0) return null;

    const gastoPorTopico = new Map<string, number>();
    const gastoPorDia = new Map<string, number>();
    for (const sessao of sessoes) {
        const minutos = (sessao.tempo_estudado || 0) / 60;
        const dia = diaDaSessao(sessao);
        gastoPorTopico.set(sessao.topico_id, (gastoPorTopico.get(sessao.topico_id) ?? 0) + minutos);
        gastoPorDia.set(dia, (gastoPorDia.get(dia) ?? 0) + minutos);
    }

    const abertos = topicos.filter(t => !t.concluido);
    const temposTerminados = topicos.filter(t => t.concluido).map(t => gastoPorTopico.get(t.id) ?? 0).filter(m => m > 0);
    const mediaPropria = temposTerminados.length >= ASSUNTOS_PARA_MEDIA;
    const minutosPorAssunto = mediaPropria
        ? Math.max(MINIMO_POR_ASSUNTO, temposTerminados.reduce((a, b) => a + b, 0) / temposTerminados.length)
        : MINUTOS_POR_ASSUNTO;

    // O que já está na fila para o assunto vale mais que a média, se for maior
    const idsAbertos = new Set(abertos.map(t => t.id));
    const planejado = new Map<string, number>();
    let outrasMetas = 0;
    for (const meta of metas) {
        if (meta.status !== 'pendente') continue;
        if (meta.topico_id && idsAbertos.has(meta.topico_id)) {
            planejado.set(meta.topico_id, (planejado.get(meta.topico_id) ?? 0) + meta.minutos);
        } else outrasMetas += meta.minutos;
    }
    const minutosRestantes = abertos.reduce(
        (total, t) =>
            total + Math.max(MINIMO_POR_ASSUNTO, planejado.get(t.id) ?? 0, minutosPorAssunto - (gastoPorTopico.get(t.id) ?? 0)),
        abertos.length ? outrasMetas : 0
    );

    // Ritmo das últimas quatro semanas, sem contar hoje, que ainda não acabou
    const primeiroDia = [...gastoPorDia.keys()].filter(Boolean).sort()[0];
    let diasDeRitmo = 0;
    let minutosDeRitmo = 0;
    for (let i = 1; diasDeRitmo < DIAS_DE_RITMO; i++) {
        const dia = addDaysISO(hoje, -i);
        if (!primeiroDia || dia < primeiroDia) break;
        if (pausas.some(p => dia >= p.inicio && (!p.fim || dia < p.fim))) continue;
        diasDeRitmo++;
        minutosDeRitmo += gastoPorDia.get(dia) ?? 0;
    }
    const ritmoReal = diasDeRitmo >= DIAS_MINIMOS_DE_RITMO && minutosDeRitmo > 0;
    const ritmoSemanal = ritmoReal ? (minutosDeRitmo / diasDeRitmo) * 7 : planoSemanal;

    const estudadoHoje = gastoPorDia.get(hoje) ?? 0;
    const terminoCom = (fator: number) =>
        abertos.length ? calcularTermino(minutosRestantes, minutosPorDia, fator, estudadoHoje, hoje, pausas) : hoje;
    const termino = terminoCom(ritmoSemanal / planoSemanal);
    const terminoPeloPlano = terminoCom(1);

    const comparar = abertos.length > 0 && !!prova && prova > hoje;
    const passa = (data: string | null) => comparar && (data === null || data >= prova!);
    return {
        totalAssuntos: topicos.length,
        faltam: abertos.length,
        minutosRestantes,
        minutosPorAssunto,
        mediaPropria,
        ritmoSemanal,
        ritmoReal,
        planoSemanal,
        termino,
        terminoPeloPlano,
        atrasado: passa(termino),
        sugestao: passa(terminoPeloPlano) ? sugerirMinutos(minutosRestantes, minutosPorDia, hoje, prova!, pausas) : null,
    };
}

export interface Simulacao {
    minutosPorDia: MinutosPorDia;
    /** Com essas horas, o dia em que o plano acaba. */
    termino: string;
    /** As horas de hoje já bastam. */
    jaBasta: boolean;
    /** Nem com 12 horas por dia: `termino` é a menor data possível. */
    impossivel: boolean;
    usaFolgas: boolean;
}

/**
 * Horas necessárias para terminar até `alvo`: soma 30 minutos por vez nos dias de estudo
 * e só depois usa os dias de folga. null quando ainda não há como prever.
 */
export function simularTermino(entrada: EntradaPrevisao, alvo: string): Simulacao | null {
    const atual = entrada.minutosPorDia;
    if (!atual) return null;
    const terminoCom = (minutosPorDia: MinutosPorDia) =>
        preverTermino({ ...entrada, minutosPorDia, prova: null })?.terminoPeloPlano ?? null;
    if (!preverTermino({ ...entrada, prova: null })) return null;

    let cenario = atual;
    let termino = terminoCom(cenario);
    const cabe = () => termino !== null && termino <= alvo;
    if (cabe()) return { minutosPorDia: atual, termino: termino!, jaBasta: true, impossivel: false, usaFolgas: false };

    const deEstudo = DIAS.filter(dia => atual[dia] > 0);
    for (const dias of [deEstudo, DIAS]) {
        while (!cabe() && dias.some(dia => cenario[dia] < MAXIMO_POR_DIA)) {
            const anterior = cenario;
            cenario = Object.fromEntries(
                DIAS.map(dia => [dia, dias.includes(dia) ? Math.max(anterior[dia], Math.min(MAXIMO_POR_DIA, anterior[dia] + 30)) : anterior[dia]])
            ) as MinutosPorDia;
            termino = terminoCom(cenario);
        }
        if (cabe()) break;
    }
    if (termino === null) return null;
    return { minutosPorDia: cenario, termino, jaBasta: false, impossivel: !cabe(), usaFolgas: DIAS.some(dia => !atual[dia] && cenario[dia] > 0) };
}
