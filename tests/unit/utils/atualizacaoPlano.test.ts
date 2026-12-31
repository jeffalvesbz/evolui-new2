import { describe, expect, it } from 'vitest';
import {
    calcularAtualizacao, mesmoPlano, type CopiaAluno, type EntradaAtualizacao, type PlanoEnviado,
} from '../../../utils/atualizacaoPlano';
import type { DiaSemana } from '../../../utils/metasDiarias';
import { planoVazio, semanaVazia, type AtividadePlano } from '../../../utils/planoCargo';

const S1 = '2026-03-02', S2 = '2026-03-09', S3 = '2026-03-16';
const QUA_S2 = '2026-03-11';
const horas = (n: number) => ({ seg: n, ter: n, qua: n, qui: n, sex: n, sab: 0, dom: 0 });
const at = (id: string, o: Partial<AtividadePlano> = {}): AtividadePlano =>
    ({ id, materiaId: 'M', assuntoId: 'A', modalidade: 'teoria', minutos: 60, ...o });
const semana = (dias: Partial<Record<DiaSemana, AtividadePlano[]>>) => ({ ...semanaVazia(), ...dias });

const base = (): PlanoEnviado => ({
    ...planoVazio(),
    dataProva: '2026-08-01',
    materias: [{ id: 'M', nome: 'História', assuntos: [{ id: 'A', nome: 'Império' }, { id: 'B', nome: 'República' }] }],
    semanas: [semana({ seg: [at('p1')] }), semana({ qui: [at('x'), at('y', { assuntoId: 'B' })], sex: [at('z')] })],
    minutosPorDia: horas(120),
    ciclo: [{ id: 'c', materiaId: 'M', minutos: 60 }],
});
const ids = { M: 'dm', A: 'ta', B: 'tb' };
const item = (id: string, o: object = {}) =>
    JSON.stringify({ link: undefined, type: 'teoria', titulo: 'Império', topicoId: 'ta', id, disciplinaId: 'dm', duracaoEstimada: 60, ...o });
const y = item('y', { topicoId: 'tb', titulo: 'República' });
const copia = (o: Partial<CopiaAluno> = {}): CopiaAluno => ({
    disciplinas: [{ id: 'dm', nome: 'História', topicos: [{ id: 'ta', titulo: 'Império' }, { id: 'tb', titulo: 'República' }] }],
    trilhas: { [S1]: { seg: [item('p1')] }, [S2]: { qui: [item('x'), y], sex: [item('z')] } },
    conclusao: {}, minutosPorDia: horas(120), dataProva: '2026-08-01',
    ciclos: [{ id: 'cic', etapas: [{ disciplina_id: 'dm', minutos: 60 }] }],
    metasPendentes: [], ...o,
});
const rodar = (novo: PlanoEnviado, aluno = copia(), o: Partial<EntradaAtualizacao> = {}) =>
    calcularAtualizacao({ base: base(), novo, ids, inicio: S1, hoje: QUA_S2, aluno, modo: 'atualizar', ...o });
const idsEm = (r: ReturnType<typeof rodar>, sem: string, dia: DiaSemana) =>
    (r.mudancas.trilhas[sem]?.[dia] ?? []).map(t => (t.startsWith('{') ? JSON.parse(t).id : t));
const meta = (id: string, dia: DiaSemana, o = {}) =>
    ({ id: `m-${id}`, chave_origem: `${S2}|${dia}|${id}|0`, modalidade: 'teoria' as const, minutos: 60, ...o });

describe('calcularAtualizacao', () => {
    it('sem mudança do mentor, nada muda', () => {
        const r = rodar(base());
        expect([r.resumo, r.mantidas, r.mudancas.metas]).toEqual([[], 0, []]);
        expect(r.mudancas.trilhas[S2].qui).toEqual([item('x'), y]);
    });

    it('inclui matéria, assunto, atividade e semana novos com ids ligados', () => {
        const novo = base();
        novo.materias[0].assuntos.push({ id: 'C', nome: 'Vargas' });
        novo.materias.push({ id: 'N', nome: 'Didática', assuntos: [{ id: 'D', nome: 'Avaliação' }] });
        novo.semanas.push(semana({ seg: [at('n1', { materiaId: 'N', assuntoId: 'D', dica: 'Leia' }), at('n2', { assuntoId: 'C' })] }));
        const { mudancas, resumo } = rodar(novo);
        expect(resumo).toEqual(['Matéria nova: Didática', '2 assuntos novos', '2 atividades novas']);
        const [n1, n2] = mudancas.trilhas[S3].seg!.map(t => JSON.parse(t));
        expect(n1).toMatchObject({ disciplinaId: mudancas.disciplinasNovas[0].id, topicoId: mudancas.ids.D, titulo: 'Avaliação', dica: 'Leia' });
        expect(n2).toMatchObject({ disciplinaId: 'dm', topicoId: mudancas.ids.C });
        expect(mudancas.topicosNovos).toContainEqual({ id: mudancas.ids.C, disciplina_id: 'dm', titulo: 'Vargas' });
    });

    it('atualiza a atividade intocada e a meta dela, mas respeita a meta editada', () => {
        const novo = base();
        novo.semanas[1].qui = [at('x', { minutos: 90 }), at('y', { assuntoId: 'B', minutos: 90 })];
        const r = rodar(novo, copia({ metasPendentes: [meta('x', 'qui'), meta('y', 'qui', { minutos: 30 })] }));
        expect(r.mudancas.metas).toEqual([expect.objectContaining({ id: 'm-x', minutos: 90, topico_id: 'ta', disciplina_nome: 'História' })]);
        expect(r.mudancas.trilhas[S2].qui!.map(t => JSON.parse(t).duracaoEstimada)).toEqual([90, 60]);
        expect([r.resumo, r.mantidas]).toEqual([['1 atividade mudou'], 1]);
    });

    it('troca o conteúdo sem desfazer o dia que o aluno escolheu', () => {
        const aluno = copia({ trilhas: { [S2]: { sab: [item('x')], qui: [y], sex: [item('z')] } } });
        const novo = base();
        novo.semanas[1].qui = [at('y', { assuntoId: 'B' })];
        novo.semanas[1].sex = [at('z'), at('x', { dica: 'Nova' })];
        const r = rodar(novo, aluno);
        expect(idsEm(r, S2, 'sab')).toEqual(['x']);
        expect(JSON.parse(r.mudancas.trilhas[S2].sab![0]).dica).toBe('Nova');
        expect(idsEm(r, S2, 'sex')).toEqual(['z']);
        expect(r.mantidas).toBe(1);
    });

    it('move a atividade intocada', () => {
        const novo = base();
        novo.semanas[1] = semana({ qui: [at('y', { assuntoId: 'B' })], sex: [at('z'), at('x')] });
        const r = rodar(novo);
        expect([idsEm(r, S2, 'qui'), idsEm(r, S2, 'sex')]).toEqual([['y'], ['z', 'x']]);
    });

    it('tira só o que o aluno não fez nem mexeu', () => {
        const novo = base();
        novo.semanas = [semana({}), semana({})];
        const aluno = copia({
            trilhas: { [S1]: { seg: [item('p1')] }, [S2]: { ter: [item('x')], qui: [y, 'topico-dele'], sex: [item('z')] } },
            conclusao: { [`${S2}-sex-z`]: true },
        });
        const r = rodar(novo, aluno);
        expect([idsEm(r, S1, 'seg'), idsEm(r, S2, 'ter'), idsEm(r, S2, 'qui'), idsEm(r, S2, 'sex')])
            .toEqual([['p1'], ['x'], ['topico-dele'], ['z']]);
        expect([r.resumo, r.mantidas]).toEqual([['1 atividade saiu'], 1]);
    });

    it('não mexe em semana passada nem traz de volta o que o aluno apagou', () => {
        const novo = base();
        novo.semanas[0].seg = [at('p1', { minutos: 10 }), at('p2')];
        novo.semanas[1].qui[0] = at('x', { minutos: 10 });
        const r = rodar(novo, copia({ trilhas: { [S1]: { seg: [item('p1')] }, [S2]: { qui: [y], sex: [item('z')] } } }));
        expect(r.mudancas.trilhas[S1].seg).toEqual([item('p1')]);
        expect([idsEm(r, S2, 'qui'), r.resumo, r.mantidas]).toEqual([['y'], [], 1]);
    });

    it('matéria apagada pelo aluno não volta na atualização, só ao restaurar', () => {
        const aluno = copia({ disciplinas: [], trilhas: {}, ciclos: [] });
        const novo = base();
        novo.semanas[1].sab = [at('n')];
        const r = rodar(novo, aluno);
        expect([r.mudancas.disciplinasNovas, r.resumo, r.mantidas]).toEqual([[], [], 1]);
        const v = rodar(novo, aluno, { modo: 'restaurar' });
        expect(v.mudancas.disciplinasNovas).toEqual([{ id: v.mudancas.ids.M, nome: 'História' }]);
        expect(v.mudancas.ids.M).not.toBe('dm');
        expect(JSON.parse(v.mudancas.trilhas[S2].sab![0]).disciplinaId).toBe(v.mudancas.ids.M);
    });

    it('nomes: corrige o intocado, mantém o do aluno e liga matéria de mesmo nome', () => {
        const novo = base();
        novo.materias[0].nome = 'História do Brasil';
        novo.materias[0].assuntos[0].nome = 'Brasil Império';
        novo.materias.push({ id: 'N', nome: 'didática', assuntos: [] });
        const aluno = copia();
        aluno.disciplinas[0].topicos[0].titulo = 'Meu Império';
        aluno.disciplinas.push({ id: 'dele', nome: 'Didática', topicos: [] });
        const r = rodar(novo, aluno);
        expect(r.mudancas.disciplinasRenomeadas).toEqual([{ id: 'dm', nome: 'História do Brasil' }]);
        expect([r.mudancas.topicosRenomeados, r.mudancas.disciplinasNovas, r.mudancas.ids.N, r.mantidas]).toEqual([[], [], 'dele', 1]);
    });

    it('horas, prova e ciclo só mudam se o aluno não tinha mudado', () => {
        const novo = { ...base(), minutosPorDia: horas(60), dataProva: '2026-09-01', ciclo: [{ id: 'c', materiaId: 'M', minutos: 30 }] };
        const r = rodar(novo);
        expect(r.mudancas).toMatchObject({ minutosPorDia: horas(60), dataProva: '2026-09-01', ciclo: { id: 'cic', etapas: [{ disciplina_id: 'dm', minutos: 30 }] } });
        const dele = copia({ minutosPorDia: horas(45), dataProva: '2026-07-01', ciclos: [{ id: 'cic', etapas: [{ disciplina_id: 'dm', minutos: 5 }] }] });
        const m = rodar(novo, dele);
        expect([m.resumo, m.mantidas, 'ciclo' in m.mudancas]).toEqual([[], 3, false]);
        const v = rodar(novo, dele, { modo: 'restaurar' });
        // O ciclo do aluno fica; o do mentor entra ao lado
        expect(v.mudancas).toMatchObject({ minutosPorDia: horas(60), dataProva: '2026-09-01', ciclo: { id: null } });
    });
});

describe('restaurar', () => {
    it('volta a trilha desta semana em diante e mantém o que foi feito', () => {
        const aluno = copia({
            trilhas: { [S1]: { seg: ['dele-antigo'] }, [S2]: { seg: ['feito-dele', 'dele'], sab: [item('x')], qui: [y] }, [S3]: { seg: ['dele'] } },
            conclusao: { [`${S2}-seg-feito-dele`]: true, [`${S2}-qui-y`]: true },
        });
        const r = rodar(base(), aluno, { modo: 'restaurar' });
        expect([idsEm(r, S1, 'seg'), idsEm(r, S2, 'seg'), idsEm(r, S2, 'sab'), idsEm(r, S2, 'qui'), idsEm(r, S2, 'sex'), idsEm(r, S3, 'seg')])
            .toEqual([['dele-antigo'], ['feito-dele'], [], ['y', 'x'], ['z'], []]);
        expect(r.resumo).toEqual(['A trilha desta semana em diante volta a ser a do mentor']);
    });
    it('desfaz a meta editada e reconhece quando já está igual', () => {
        const r = rodar(base(), copia({ metasPendentes: [meta('x', 'qui', { minutos: 15 })] }), { modo: 'restaurar' });
        expect(r.mudancas.metas).toEqual([expect.objectContaining({ id: 'm-x', minutos: 60 })]);
        expect(rodar(base(), copia(), { modo: 'restaurar' }).resumo).toEqual([]);
    });
});

it('mesmoPlano ignora cadernos e ordem das chaves', () => {
    const b = base();
    const [m] = b.materias;
    const outro = { ...b, dicaCaderno: 'x', materias: [{ assuntos: m.assuntos.map(a => ({ ...a, caderno: 'https://t/1' })), nome: m.nome, id: m.id }] };
    expect(mesmoPlano(b, outro)).toBe(true);
    expect(mesmoPlano(b, { ...b, dataProva: null })).toBe(false);
});
