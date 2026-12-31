import type { Revisao } from '../types';
import { addDaysISO } from './dateUtils';

/** Um assunto com revisões por fazer. A primeira da lista é a próxima. */
export interface AssuntoParaRevisar {
    chave: string;
    revisoes: Revisao[];
    dia: string;
}

export const diaDaRevisao = (revisao: Pick<Revisao, 'data_prevista'>) => revisao.data_prevista.slice(0, 10);

/** Junta as revisões de cada assunto em uma linha só e separa o que é para hoje do que vem depois. */
export function agruparRevisoes(revisoes: Revisao[], hoje: string): { paraHoje: AssuntoParaRevisar[]; proximas: AssuntoParaRevisar[] } {
    const porAssunto = new Map<string, Revisao[]>();
    for (const r of revisoes) {
        if (r.status === 'concluida') continue;
        const chave = r.topico_id || r.conteudo;
        porAssunto.set(chave, [...(porAssunto.get(chave) ?? []), r]);
    }
    const assuntos = [...porAssunto]
        .map(([chave, lista]): AssuntoParaRevisar => {
            const ordenadas = lista.sort((a, b) => a.data_prevista.localeCompare(b.data_prevista));
            return { chave, revisoes: ordenadas, dia: diaDaRevisao(ordenadas[0]) };
        })
        .sort((a, b) => a.dia.localeCompare(b.dia) || a.revisoes[0].conteudo.localeCompare(b.revisoes[0].conteudo));
    return { paraHoje: assuntos.filter(a => a.dia <= hoje), proximas: assuntos.filter(a => a.dia > hoje) };
}

/** Quantos assuntos há para revisar em cada um dos próximos dias. O que atrasou conta em hoje. */
export function agendaDeRevisoes(revisoes: Revisao[], hoje: string, dias = 14): { dia: string; total: number }[] {
    const porDia = new Map<string, Set<string>>();
    for (const r of revisoes) {
        if (r.status === 'concluida') continue;
        const dia = diaDaRevisao(r) < hoje ? hoje : diaDaRevisao(r);
        porDia.set(dia, (porDia.get(dia) ?? new Set()).add(r.topico_id || r.conteudo));
    }
    return Array.from({ length: dias }, (_, i) => addDaysISO(hoje, i)).map(dia => ({ dia, total: porDia.get(dia)?.size ?? 0 }));
}
