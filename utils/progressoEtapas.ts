import type { Disciplina, Revisao, SessaoEstudo } from '../types';
import type { MetaDiaria } from './metasDiarias';

/** Metas de questões e de revisão, planejadas ou concluídas. */
export type MetaEtapa = Pick<MetaDiaria, 'topico_id' | 'modalidade' | 'status'>;

export interface Contagem {
    feitos: number;
    total: number;
}

export interface EtapasAssunto {
    id: string;
    titulo: string;
    teoria: 'concluida' | 'andamento' | 'nao_iniciada';
    questoes: number;
    certas: number;
    metasQuestoes: Contagem;
    revisoes: Contagem;
}

export interface EtapasTotais {
    /** Assuntos com a teoria concluída. */
    teoria: Contagem;
    /** Assuntos com questões feitas. */
    questoes: Contagem;
    /** Revisões feitas, de todas as agendadas. */
    revisoes: Contagem;
}

export interface EtapasDisciplina extends EtapasTotais {
    id: string;
    nome: string;
    assuntos: EtapasAssunto[];
}

export const porcentagem = (parte: number, total: number): number => (total > 0 ? Math.round((parte / total) * 100) : 0);

const somar = (itens: Contagem[]): Contagem =>
    itens.reduce((t, i) => ({ feitos: t.feitos + i.feitos, total: t.total + i.total }), { feitos: 0, total: 0 });

export function calcularEtapas(params: {
    disciplinas: Disciplina[];
    sessoes: SessaoEstudo[];
    revisoes: Revisao[];
    metas: MetaEtapa[];
}): { geral: EtapasTotais; disciplinas: EtapasDisciplina[] } {
    const assuntos = new Map<string, EtapasAssunto>();
    const disciplinas = params.disciplinas
        .filter(d => !d.is_deck_only && d.topicos?.length)
        .map(d => ({
            id: d.id,
            nome: d.nome,
            assuntos: d.topicos.map(t => {
                const assunto: EtapasAssunto = {
                    id: t.id,
                    titulo: t.titulo,
                    teoria: t.concluido ? 'concluida' : 'nao_iniciada',
                    questoes: 0,
                    certas: 0,
                    metasQuestoes: { feitos: 0, total: 0 },
                    revisoes: { feitos: 0, total: 0 },
                };
                assuntos.set(t.id, assunto);
                return assunto;
            }),
        }));

    for (const sessao of params.sessoes) {
        const assunto = assuntos.get(sessao.topico_id);
        if (!assunto) continue;
        if (assunto.teoria === 'nao_iniciada') assunto.teoria = 'andamento';
        assunto.certas += sessao.questoes_certas ?? 0;
        assunto.questoes += (sessao.questoes_certas ?? 0) + (sessao.questoes_erradas ?? 0);
    }
    const contar = (contagem: Contagem, feito: boolean) => {
        contagem.total++;
        if (feito) contagem.feitos++;
    };
    for (const revisao of params.revisoes) {
        const assunto = assuntos.get(revisao.topico_id);
        if (assunto) contar(assunto.revisoes, revisao.status === 'concluida');
    }
    for (const meta of params.metas) {
        const assunto = meta.topico_id ? assuntos.get(meta.topico_id) : undefined;
        if (!assunto || meta.status === 'cancelada') continue;
        if (meta.modalidade === 'revisao') contar(assunto.revisoes, meta.status === 'concluida');
        if (meta.modalidade === 'questao') contar(assunto.metasQuestoes, meta.status === 'concluida');
    }

    const comTotais = disciplinas.map(d => ({
        ...d,
        teoria: { feitos: d.assuntos.filter(a => a.teoria === 'concluida').length, total: d.assuntos.length },
        questoes: {
            feitos: d.assuntos.filter(a => a.questoes > 0 || a.metasQuestoes.feitos > 0).length,
            total: d.assuntos.length,
        },
        revisoes: somar(d.assuntos.map(a => a.revisoes)),
    }));
    return {
        geral: {
            teoria: somar(comTotais.map(d => d.teoria)),
            questoes: somar(comTotais.map(d => d.questoes)),
            revisoes: somar(comTotais.map(d => d.revisoes)),
        },
        disciplinas: comTotais,
    };
}

export interface AcertosMes {
    /** AAAA-MM */
    mes: string;
    /** null quando não houve questões: o gráfico fica sem ponto, em vez de cair para 0%. */
    acertos: number | null;
    certas: number;
    questoes: number;
}

/** % de acertos nos últimos 12 meses, do mais antigo para o atual. `topicos` limita a uma matéria. */
export function calcularAcertosPorMes(sessoes: SessaoEstudo[], hoje: string, topicos?: Set<string>): AcertosMes[] {
    const [ano, mesAtual] = hoje.split('-').map(Number);
    const meses: AcertosMes[] = Array.from({ length: 12 }, (_, i) => ({
        mes: new Date(Date.UTC(ano, mesAtual - 12 + i, 1)).toISOString().slice(0, 7),
        acertos: null,
        certas: 0,
        questoes: 0,
    }));
    const porMes = new Map(meses.map(m => [m.mes, m]));
    for (const sessao of sessoes) {
        const mes = porMes.get((sessao.data_estudo ?? '').slice(0, 7));
        if (!mes || (topicos && !topicos.has(sessao.topico_id))) continue;
        mes.certas += sessao.questoes_certas ?? 0;
        mes.questoes += (sessao.questoes_certas ?? 0) + (sessao.questoes_erradas ?? 0);
    }
    for (const mes of meses) if (mes.questoes > 0) mes.acertos = porcentagem(mes.certas, mes.questoes);
    return meses;
}
