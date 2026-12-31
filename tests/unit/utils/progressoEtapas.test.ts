import { describe, expect, it } from 'vitest';
import type { Disciplina, Revisao, SessaoEstudo } from '../../../types';
import { calcularAcertosPorMes, calcularEtapas, type MetaEtapa } from '../../../utils/progressoEtapas';

const materia = (id: string, topicos: [string, boolean][], extra: Partial<Disciplina> = {}) =>
    ({ id, nome: id, topicos: topicos.map(([t, concluido]) => ({ id: t, titulo: t, concluido })), ...extra }) as Disciplina;
const sessao = (topico: string, certas?: number, erradas?: number, dia = '2026-03-10') =>
    ({ topico_id: topico, data_estudo: dia, tempo_estudado: 60, questoes_certas: certas, questoes_erradas: erradas }) as SessaoEstudo;
const revisao = (topico: string, status: string) => ({ topico_id: topico, status }) as Revisao;
const meta = (topico_id: string | null, modalidade: string, status: string) => ({ topico_id, modalidade, status }) as MetaEtapa;
const calcular = (p: Partial<Parameters<typeof calcularEtapas>[0]> = {}) =>
    calcularEtapas({ disciplinas: [materia('dir', [['a', true], ['b', false], ['c', false]])], sessoes: [], revisoes: [], metas: [], ...p });

describe('calcularEtapas', () => {
    it('separa a teoria em concluída, em andamento e não iniciada', () => {
        const { disciplinas, geral } = calcular({ sessoes: [sessao('a'), sessao('b')] });
        expect(disciplinas[0].assuntos.map(a => a.teoria)).toEqual(['concluida', 'andamento', 'nao_iniciada']);
        expect(geral.teoria).toEqual({ feitos: 1, total: 3 });
    });

    it('soma as questões do assunto e conta a meta concluída mesmo sem números', () => {
        const { disciplinas, geral } = calcular({
            sessoes: [sessao('a', 7, 3), sessao('a', 5), sessao('b', 0, 0)],
            metas: [meta('b', 'questao', 'pendente'), meta('c', 'questao', 'concluida'), meta('c', 'questao', 'pendente'), meta('c', 'questao', 'cancelada')],
        });
        const [a, , c] = disciplinas[0].assuntos;
        expect(a).toMatchObject({ questoes: 15, certas: 12 });
        expect(c).toMatchObject({ questoes: 0, metasQuestoes: { feitos: 1, total: 2 } });
        expect(geral.questoes).toEqual({ feitos: 2, total: 3 });
    });

    it('junta as revisões agendadas e as metas de revisão', () => {
        const { geral } = calcular({
            revisoes: [revisao('a', 'concluida'), revisao('a', 'pendente'), revisao('a', 'atrasada'), revisao('outro', 'concluida')],
            metas: [meta('b', 'revisao', 'concluida'), meta('b', 'revisao', 'cancelada'), meta(null, 'revisao', 'concluida'), meta('b', 'teoria', 'concluida')],
        });
        expect(geral.revisoes).toEqual({ feitos: 2, total: 4 });
    });

    it('ignora baralhos avulsos e matérias sem assuntos', () => {
        const { disciplinas, geral } = calcular({ disciplinas: [materia('x', []), materia('y', [['z', true]], { is_deck_only: true })] });
        expect(disciplinas).toEqual([]);
        expect(geral.teoria).toEqual({ feitos: 0, total: 0 });
    });
});

describe('calcularAcertosPorMes', () => {
    it('cobre 12 meses, passando pela virada do ano, até o mês atual', () => {
        const meses = calcularAcertosPorMes([], '2026-03-31').map(m => m.mes);
        expect(meses).toHaveLength(12);
        expect([meses[0], meses[8], meses[9], meses[11]]).toEqual(['2025-04', '2025-12', '2026-01', '2026-03']);
    });

    it('mês sem questões fica sem valor; mês só com erros é 0%', () => {
        const meses = calcularAcertosPorMes(
            [sessao('a', 3, 1, '2026-03-01'), sessao('b', 1, 3, '2026-03-31T10:00:00'), sessao('a', undefined, undefined, '2026-02-10'), sessao('a', 0, 5, '2026-01-10'), sessao('a', 9, 0, '2025-03-10')],
            '2026-03-15'
        );
        expect(meses.slice(-3).map(m => m.acertos)).toEqual([0, null, 50]);
        expect(meses.slice(0, -3).every(m => m.acertos === null)).toBe(true);
    });

    it('filtra pelos assuntos da matéria', () => {
        const r = calcularAcertosPorMes([sessao('a', 3, 1), sessao('b', 0, 9)], '2026-03-15', new Set(['a']));
        expect(r[11]).toMatchObject({ acertos: 75, certas: 3, questoes: 4 });
    });
});
