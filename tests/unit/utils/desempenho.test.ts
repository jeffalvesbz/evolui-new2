import { describe, expect, it } from 'vitest';
import type { Disciplina, SessaoEstudo, Simulation } from '../../../types';
import { analisarQuestoes, darNotas, juntarRegistros, melhorSequencia, resumirPlano, somarMinutos, tempoPorIntervalo, tempoPorMateria } from '../../../utils/desempenho';

const HOJE = '2026-12-31';
const disciplinas = [
    { id: 'pt', nome: 'Português', topicos: [{ id: 'crase', titulo: 'Crase', concluido: true }, { id: 'reg', titulo: 'Regência' }] },
    { id: 'hi', nome: 'História', topicos: [{ id: 'imp', titulo: 'Império' }] },
] as unknown as Disciplina[];
let n = 0;
const sessao = (data_estudo: string, topico_id: string, certas = 0, erradas = 0, minutos = 30) =>
    ({ id: `s${++n}`, data_estudo, topico_id, tempo_estudado: minutos * 60, questoes_certas: certas, questoes_erradas: erradas }) as SessaoEstudo;
const simulado = (date: string, correct: number, wrong: number, blank?: number) =>
    ({ id: date, name: 'S', date, correct, wrong, blank, duration_minutes: 240 }) as Simulation;

describe('analisarQuestoes', () => {
    const sessoes = [
        sessao('2026-12-02', 'crase', 6, 4), // primeiro dia dos 30
        sessao('2026-12-01', 'crase', 4, 6), // período anterior
        sessao(HOJE, 'reg', 1, 3), // menos de cinco questões
        sessao('2026-12-20', 'imp', 2, 8),
        sessao('2026-12-20', 'apagado', 5, 5),
        sessao('2026-12-20', 'crase'),
    ];
    it('separa o período e compara com o anterior', () => {
        const r = analisarQuestoes(disciplinas, sessoes, HOJE, 30);
        expect(r.geral).toEqual({ certas: 14, questoes: 34, porcentagem: 41 });
        expect(r.materias.find(m => m.materia === 'Português')).toMatchObject({ questoes: 14, porcentagem: 50, diferenca: 10 });
        expect(r.materias.find(m => m.materia === 'História')?.diferenca).toBeNull();
        expect(r.materias.map(m => m.materia)).toContain('Outros');
    });
    it('só avalia assunto com cinco questões, do pior para o melhor', () => {
        expect(analisarQuestoes(disciplinas, sessoes, HOJE, 30).assuntos.map(a => [a.titulo, a.porcentagem])).toEqual([['Império', 20], ['Crase', 60]]);
    });
    it('com tudo, não compara; sem questões, não inventa zero', () => {
        const tudo = analisarQuestoes(disciplinas, sessoes, HOJE, null);
        expect(tudo.geral?.questoes).toBe(44);
        expect(tudo.materias.every(m => m.diferenca === null)).toBe(true);
        expect(analisarQuestoes(disciplinas, [], HOJE, 30)).toEqual({ geral: null, materias: [], assuntos: [] });
    });
});

it('resumirPlano junta tempo e acertos às etapas', () => {
    const { materias } = resumirPlano({ disciplinas, sessoes: [sessao(HOJE, 'crase', 3, 1, 60), sessao(HOJE, 'reg', 0, 0, 30)], revisoes: [], metas: [] });
    expect(materias[0]).toMatchObject({ minutos: 90, questoesFeitas: 4, acertos: 75, teoria: { feitos: 1, total: 2 } });
    expect(materias[1]).toMatchObject({ minutos: 0, questoesFeitas: 0, acertos: null });
});

describe('horas de estudo', () => {
    const sessoes = [sessao(HOJE, 'crase', 0, 0, 60), sessao('2026-12-27', 'imp', 0, 0, 30), sessao('2027-01-05', 'imp', 0, 0, 500)];
    const registros = juntarRegistros(disciplinas, sessoes, [simulado('2026-12-28', 1, 1)], new Map([[sessoes[0].id, 'teoria' as const]]), HOJE);
    it('conta os simulados e ignora o futuro', () => {
        expect(somarMinutos(registros)).toBe(330);
        expect(tempoPorMateria(registros).map(m => [m.materia, m.minutos])).toEqual([['Simulados', 240], ['Português', 60], ['História', 30]]);
    });
    it('agrupa por dia, semana e mês', () => {
        const dias = tempoPorIntervalo(registros, HOJE, 'dia');
        expect([dias.length, dias[29].tipos.teoria]).toEqual([30, 60]);
        const semanas = tempoPorIntervalo(registros, HOJE, 'semana');
        expect(semanas[11]).toEqual({ inicio: '2026-12-28', tipos: { teoria: 60, questoes: 240, revisao: 0, outro: 0 } });
        expect(semanas[10].tipos.outro).toBe(30);
        const meses = tempoPorIntervalo(registros, '2027-01-05', 'mes');
        expect([meses[0].inicio, meses[10].inicio, meses[10].tipos.teoria]).toEqual(['2026-02-01', '2026-12-01', 60]);
    });
});

it('melhorSequencia atravessa o ano e ignora repetidos', () => {
    expect(melhorSequencia(['2027-01-01', '2026-12-30', '2026-12-31', '2026-12-31', '2026-12-01'])).toBe(3);
    expect(melhorSequencia([])).toBe(0);
});

it('darNotas conta as em branco e põe o mais recente primeiro', () => {
    const r = darNotas([simulado('2026-10-04', 62, 47, 11), simulado('2026-12-20T00:00:00Z', 78, 32, 10), simulado('2026-01-01', 0, 0)]);
    expect(r.map(s => [s.date, s.nota, s.liquida])).toEqual([['2026-12-20', 65, 46], ['2026-10-04', 52, 15], ['2026-01-01', 0, 0]]);
});
