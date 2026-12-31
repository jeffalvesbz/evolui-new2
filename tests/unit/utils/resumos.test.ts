import { describe, expect, it } from 'vitest';
import type { Disciplina, SessaoEstudo } from '../../../types';
import type { MetaDiaria } from '../../../utils/metasDiarias';
import { diasSeguidos, historicoDoAssunto, resumirDia, resumirEstudos } from '../../../utils/resumos';

const sessao = (data_estudo: string, extra: Partial<SessaoEstudo> = {}) =>
    ({ id: data_estudo, topico_id: 'crase', tempo_estudado: 1800, data_estudo, studyPlanId: 'p', ...extra }) as SessaoEstudo;
const disciplinas = [
    { id: 'pt', nome: 'Português', topicos: [{ id: 'crase', titulo: 'Crase', concluido: true }, { id: 'reg', titulo: 'Regência', concluido: false }] },
    { id: 'hi', nome: 'História', topicos: [{ id: 'imp', titulo: 'Império', concluido: false }] },
    { id: 'dk', nome: 'Baralho', is_deck_only: true, topicos: [{ id: 'x', titulo: 'X', concluido: true }] },
] as unknown as Disciplina[];
const ZERO = { teoria: 0, questoes: 0, revisao: 0, outro: 0 };
const HOJE = '2026-12-31';

describe('diasSeguidos', () => {
    it('conta até hoje e atravessa a virada do ano', () => {
        expect(diasSeguidos(['2026-12-31', '2027-01-01', '2027-01-01', '2026-12-29'].map(d => sessao(d)), '2027-01-01')).toBe(2);
    });
    it('continua valendo quando ainda não estudou hoje, e zera depois de um dia parado', () => {
        expect(diasSeguidos([sessao('2026-12-30'), sessao('2026-12-29')], HOJE)).toBe(2);
        expect(diasSeguidos([sessao('2026-12-29')], HOJE)).toBe(0);
        expect(diasSeguidos([], HOJE)).toBe(0);
    });
});

it('resumirDia soma atividades, tempo e matérias', () => {
    const meta = (status: string, minutos: number, disciplina_id: string | null, disciplina_nome = '') =>
        ({ status, minutos, disciplina_id, disciplina_nome }) as MetaDiaria;
    expect(resumirDia([meta('concluida', 30, 'pt'), meta('pendente', 60, 'pt'), meta('pendente', 90, null, 'Avulsa')])).toEqual({
        feitas: 1, total: 3, minutosFeitos: 30, minutosTotal: 180, materias: 2,
    });
});

describe('resumirEstudos', () => {
    it('calcula os números do início', () => {
        const r = resumirEstudos(disciplinas, [
            sessao('2026-11-01', { questoes_certas: 0, questoes_erradas: 10 }),
            sessao('2026-12-29T10:00:00', { questoes_certas: 8, questoes_erradas: 2 }),
            sessao('2026-12-31', { topico_id: 'imp', tempo_estudado: 3600, questoes_certas: 1, questoes_erradas: 1 }),
            sessao('2026-12-30', { topico_id: 'sumiu', tempo_estudado: 600 }),
        ], [
            { sessao_id: '2026-12-29T10:00:00', modalidade: 'questao' },
            { sessao_id: '2026-12-31', modalidade: 'lei_seca' },
            { sessao_id: null, modalidade: 'revisao' },
        ] as MetaDiaria[], HOJE, '2026-12-28');
        expect(r).toMatchObject({ edital: 33, minutos: 130, dias: 4, acertos30: 75 });
        expect(r.acertosPorMateria).toEqual([{ materia: 'História', questoes: 2, porcentagem: 50 }, { materia: 'Português', questoes: 10, porcentagem: 80 }]);
        expect(r.tempoPorMateria).toEqual([
            { materia: 'História', minutos: 60, tipos: { ...ZERO, teoria: 60 } },
            { materia: 'Português', minutos: 30, tipos: { ...ZERO, questoes: 30 } },
            { materia: 'Outros', minutos: 10, tipos: { ...ZERO, outro: 10 } },
        ]);
        expect(r.tempoPorDia).toEqual([ZERO, { ...ZERO, questoes: 30 }, { ...ZERO, outro: 10 }, { ...ZERO, teoria: 60 }, ZERO, ZERO, ZERO]);
        expect(r.ultimos.map(u => u.titulo)).toEqual(['Império', 'Estudo sem assunto', 'Crase', 'Crase']);
    });
    it('fica vazio sem dados, sem dividir por zero', () => {
        expect(resumirEstudos([], [], [], HOJE, '2026-12-28')).toEqual({
            edital: null, minutos: 0, dias: 0, acertos30: null, acertosPorMateria: [], tempoPorMateria: [], tempoPorDia: Array(7).fill(ZERO), ultimos: [],
        });
    });
});

it('historicoDoAssunto olha só o assunto pedido', () => {
    const sessoes = [sessao('2026-12-24', { questoes_certas: 3, questoes_erradas: 1 }), sessao('2026-12-20', { topico_id: 'imp' })];
    expect(historicoDoAssunto(sessoes, 'crase', HOJE)).toEqual({ minutos: 30, acertos: 75, diasDesdeUltimo: 7 });
    expect(historicoDoAssunto(sessoes, null, HOJE)).toEqual({ minutos: 0, acertos: null, diasDesdeUltimo: null });
});
