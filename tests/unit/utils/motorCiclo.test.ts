import { describe, expect, it } from 'vitest';
import type { Disciplina } from '../../../types';
import { getSaoPauloDateISO } from '../../../utils/dateUtils';
import { type MetaDiaria, type MinutosPorDia, replanejarMetas } from '../../../utils/metasDiarias';
import {
    type CicloPlano, alternarEtapa, etapasLigadas, lerDias, lerReposicao, metaDoCiclo, ordenarAssuntos, posicaoDepois, preencherComCiclo, resumirMudanca,
} from '../../../utils/motorCiclo';

// 2026-03-16 é uma segunda-feira
const SEG = '2026-03-16', TER = '2026-03-17', QUA = '2026-03-18', QUI = '2026-03-19', LONGE = '2027-03-16';
const horas = (n: number, m: Partial<MinutosPorDia> = {}): MinutosPorDia =>
    ({ seg: n, ter: n, qua: n, qui: n, sex: n, sab: n, dom: n, ...m });
const meta = (id: string, data: string, extra: Partial<MetaDiaria> = {}): MetaDiaria => ({
    id, study_plan_id: 'p', disciplina_id: 'X', topico_id: `t-${id}`, disciplina_nome: 'X', titulo: id,
    modalidade: 'teoria', minutos: 60, data_original: data, data_planejada: data, ordem: 0, status: 'pendente',
    origem: 'trilha', chave_origem: null, data_conclusao: null, sessao_id: null, efeitos: null, ...extra,
});
const materia = (id: string, assuntos: number): Disciplina => ({
    id, nome: id, progresso: 0, anotacoes: '', studyPlanId: 'p',
    topicos: Array.from({ length: assuntos }, (_, i) => ({
        id: `${id}-${i + 1}`, titulo: `${i + 1}. Assunto`, concluido: false, nivelDificuldade: 'médio', ultimaRevisao: null, proximaRevisao: null,
    })),
});
const ciclo = (siglas: string, posicao = 0, minutos = 60): CicloPlano =>
    ({ id: 'c', posicao, etapas: siglas.split(' ').map(disciplinaId => ({ disciplinaId, minutos })) });

/** Replaneja e preenche, como o app faz. */
const planejar = (o: { metas?: MetaDiaria[]; ciclo: CicloPlano; disciplinas: Disciplina[]; horas: MinutosPorDia; hoje?: string; ate?: string; limite?: number }) => {
    const hoje = o.hoje ?? SEG;
    const { metas } = replanejarMetas(o.metas ?? [], o.horas, hoje, o.limite ?? null);
    const atividades = preencherComCiclo({
        metas, ciclo: o.ciclo, disciplinas: o.disciplinas, minutosPorDia: o.horas, limiteTeoria: o.limite ?? null, hoje, ate: o.ate ?? hoje,
    });
    return { metas, atividades };
};
const etapas = (atividades: { data: string; etapa: number }[], dia: string) => atividades.filter(a => a.data === dia).map(a => a.etapa + 1);

describe('ciclo de 36 etapas', () => {
    const siglas = 'PORT BIB DADM BIB SIST BIB PORT BIB ING BIB CI RICD PORT BIB NOC BIB DADM BIB PORT BIB ING BIB SIST DCONST PORT BIB DADM BIB CI BIB PORT BIB INF BIB RICD ADM';
    const c = ciclo(siglas, 30, 30);
    const disciplinas = [...new Set(siglas.split(' '))].map(id => materia(id, 60));

    it('continua da etapa 31 e segue no dia seguinte', () => {
        const { atividades } = planejar({ ciclo: c, disciplinas, horas: horas(420), ate: TER });
        expect(etapas(atividades, SEG)).toEqual([31, 32, 33, 34, 35, 36, 1, 2, 3, 4, 5, 6, 7, 8]);
        expect(etapas(atividades, TER)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
    });

    it('gravar o dia de hoje e abrir de novo não muda nada, e amanhã começa na 9', () => {
        const primeiro = planejar({ ciclo: c, disciplinas, horas: horas(420) }).atividades;
        const metas = primeiro.map((a, i) => metaDoCiclo(a, 'p', i));
        const c2 = { ...c, posicao: posicaoDepois(c, primeiro) };
        expect(c2.posicao).toBe(8);
        const denovo = planejar({ metas, ciclo: c2, disciplinas, horas: horas(420), ate: TER });
        expect(denovo.metas).toEqual(metas);
        expect(etapas(denovo.atividades, SEG)).toEqual([]);
        expect(etapas(denovo.atividades, TER)[0]).toBe(9);
    });
});

describe('preencherComCiclo', () => {
    const disciplinas = [materia('A', 5), materia('B', 5)];

    it('o que tem dia marcado entra primeiro e o ciclo usa o resto', () => {
        const { metas, atividades } = planejar({ metas: [meta('marcada', SEG)], ciclo: ciclo('A B'), disciplinas, horas: horas(180) });
        expect(metas[0].data_planejada).toBe(SEG);
        expect(atividades.map(a => a.topicoId)).toEqual(['A-1', 'B-1']);
    });

    it('atraso que cabe hoje deixa menos espaço para o ciclo; atraso de vários dias ocupa os próximos', () => {
        const um = planejar({ metas: [meta('velha', '2026-03-12')], ciclo: ciclo('A B'), disciplinas, horas: horas(120) });
        expect(um.atividades).toHaveLength(1);
        const varias = planejar({
            metas: ['a', 'b', 'c'].map((id, ordem) => meta(id, '2026-03-10', { ordem })), ciclo: ciclo('A B'), disciplinas, horas: horas(120), ate: TER,
        });
        expect(varias.metas.map(m => m.data_planejada)).toEqual([SEG, SEG, TER]);
        expect(varias.atividades.map(a => a.data)).toEqual([TER]);
    });

    it('pula a folga no meio', () => {
        const { atividades } = planejar({ ciclo: ciclo('A B'), disciplinas, horas: horas(60, { ter: 0 }), ate: QUA });
        expect(atividades.map(a => a.data)).toEqual([SEG, QUA]);
    });

    it('repete a matéria com o próximo assunto e pula as que já acabaram', () => {
        const { atividades } = planejar({ ciclo: ciclo('A B B'), disciplinas: [materia('A', 1), materia('B', 5)], horas: horas(300) });
        expect(atividades.map(a => a.topicoId)).toEqual(['A-1', 'B-1', 'B-2', 'B-3', 'B-4']);
    });

    it('acaba quando todas as matérias acabam', () => {
        const curtas = [materia('A', 1), materia('B', 1)];
        expect(planejar({ ciclo: ciclo('A B'), disciplinas: curtas, horas: horas(60), ate: LONGE }).atividades).toHaveLength(2);
        expect(planejar({ ciclo: ciclo('A Z'), disciplinas: [], horas: horas(60), ate: LONGE }).atividades).toEqual([]);
    });

    it('não repete assunto concluído, desligado ou que já está na fila', () => {
        const a = materia('A', 4);
        a.topicos[0].concluido = true;
        a.topicos[1].ativo = false;
        const naFila = meta('x', QUI, { disciplina_id: 'A', topico_id: 'A-3' });
        expect(planejar({ metas: [naFila], ciclo: ciclo('A'), disciplinas: [a], horas: horas(300) }).atividades.map(x => x.topicoId)).toEqual(['A-4']);
        expect(planejar({ ciclo: ciclo('A'), disciplinas: [{ ...a, ativo: false }], horas: horas(300) }).atividades).toEqual([]);
    });

    it('usa a ordem do mentor quando ela existe e o número do título quando não', () => {
        const a = materia('A', 11);
        const embaralhada = { ...a, topicos: [...a.topicos].reverse() };
        expect(planejar({ ciclo: ciclo('A'), disciplinas: [embaralhada], horas: horas(60) }).atividades[0].topicoId).toBe('A-1');
        const comOrdem = { ...a, topicos: a.topicos.map((t, i) => ({ ...t, ordem: 11 - i })) };
        expect(planejar({ ciclo: ciclo('A'), disciplinas: [comOrdem], horas: horas(60) }).atividades[0].topicoId).toBe('A-11');
    });

    it('etapa maior que o dia fica sozinha no dia vazio de maior tempo', () => {
        const c: CicloPlano = { id: 'c', posicao: 0, etapas: [{ disciplinaId: 'A', minutos: 60 }, { disciplinaId: 'B', minutos: 300 }] };
        const { atividades } = planejar({ ciclo: c, disciplinas, horas: horas(60, { qua: 120 }), ate: QUI });
        expect(atividades.map(a => [a.disciplinaId, a.data])).toEqual([['A', SEG], ['B', QUA], ['A', QUI]]);
    });

    it('respeita o limite de matérias de teoria por dia', () => {
        const tres = [...disciplinas, materia('C', 5)];
        const { atividades } = planejar({ ciclo: ciclo('A B C'), disciplinas: tres, horas: horas(240), limite: 2, ate: TER });
        expect(atividades.filter(a => a.data === SEG).map(a => a.disciplinaId)).toEqual(['A', 'B']);
        expect(atividades.filter(a => a.data === TER)[0].disciplinaId).toBe('C');
    });

    it('sem horas em nenhum dia, ou sem ciclo, não cria nada', () => {
        expect(planejar({ ciclo: ciclo('A'), disciplinas, horas: horas(0) }).atividades).toEqual([]);
        expect(planejar({ ciclo: { id: 'c', etapas: [], posicao: 0 }, disciplinas, horas: horas(60) }).atividades).toEqual([]);
    });

    it('mostra o que passa da data da prova', () => {
        const { atividades } = planejar({ ciclo: ciclo('A B'), disciplinas, horas: horas(120), ate: LONGE });
        expect(atividades).toHaveLength(10);
        expect(atividades.filter(a => a.data >= QUA)).toHaveLength(6);
    });

    it('o dia muda à meia-noite de Brasília', () => {
        expect(getSaoPauloDateISO(new Date('2026-03-17T00:30:00Z'))).toBe(SEG);
        expect(getSaoPauloDateISO(new Date('2026-03-17T03:00:00Z'))).toBe(TER);
    });
});

describe('metas presas', () => {
    it('ocupam o dia primeiro e não saem dele', () => {
        const r = replanejarMetas([meta('a', TER), meta('presa', SEG, { data_planejada: TER, presa: true })], horas(60), SEG).metas;
        expect(r.map(m => m.data_planejada)).toEqual([QUA, TER]);
    });

    it('adiantadas ficam em hoje mesmo passando do tempo', () => {
        const metas = [meta('a', TER, { data_planejada: SEG, presa: true }), meta('b', TER, { data_planejada: SEG, presa: true })];
        expect(replanejarMetas(metas, horas(60), SEG).metas).toEqual(metas);
    });

    it('adiantadas não empurram o que já era de hoje, nem depois de concluídas', () => {
        const adiantada = meta('b', TER, { data_planejada: SEG, presa: true });
        const feita = meta('c', QUA, { data_planejada: SEG, presa: true, status: 'concluida', data_conclusao: SEG });
        expect(replanejarMetas([meta('a', SEG), adiantada, feita], horas(60), SEG).metas[0].data_planejada).toBe(SEG);
    });

    it('voltam à fila se o dia passar', () => {
        const [r] = replanejarMetas([meta('a', TER, { data_planejada: SEG, presa: true })], horas(60), TER).metas;
        expect(r).toMatchObject({ data_planejada: TER, presa: false });
    });
});

describe('resumirMudanca', () => {
    it('conta o que entrou e o que saiu de hoje', () => {
        const antes = [meta('a', SEG), meta('b', TER), meta('c', TER, { ordem: 1 })];
        const { metas } = replanejarMetas(antes, horas(120), TER);
        expect(resumirMudanca(antes, metas, TER)).toBe('1 atividade que ficou para trás entrou em hoje e 1 atividade passou para amanhã.');
    });

    it('não diz nada quando nada mudou', () => {
        const metas = [meta('a', SEG)];
        expect(resumirMudanca(metas, metas, SEG)).toBeNull();
    });
});

describe('etapas por matéria e assunto', () => {
    it('o assunto segue a matéria até ter escolha própria', () => {
        expect(etapasLigadas({ etapas: ['questao'] }, {})).toEqual(['questao']);
        expect(etapasLigadas({ etapas: ['questao'] }, { etapas: ['teoria'] })).toEqual(['teoria']);
        expect(etapasLigadas({ ativo: false }, { etapas: ['teoria'] })).toEqual([]);
        expect(etapasLigadas({}, { ativo: false })).toEqual([]);
    });

    it('voltar ao padrão apaga a escolha, e desligar tudo tira do plano', () => {
        expect(alternarEtapa(['teoria', 'questao', 'revisao'], 'questao')).toEqual({ ativo: true, etapas: ['teoria', 'revisao'] });
        expect(alternarEtapa(['teoria', 'revisao'], 'questao')).toEqual({ ativo: true, etapas: null });
        expect(alternarEtapa(['teoria'], 'teoria')).toEqual({ ativo: false });
        expect(alternarEtapa([], 'revisao')).toEqual({ ativo: true, etapas: ['revisao'] });
    });

    it('sem o estudo, o ciclo traz as questões; assunto fora do plano é pulado', () => {
        const a = { ...materia('A', 3), etapas: ['questao' as const] };
        a.topicos[0] = { ...a.topicos[0], ativo: false };
        const { atividades } = planejar({ ciclo: ciclo('A'), disciplinas: [a], horas: horas(120) });
        expect(atividades.map(x => [x.topicoId, x.modalidade])).toEqual([['A-2', 'questao'], ['A-3', 'questao']]);
        expect(metaDoCiclo(atividades[0], 'p', 0).modalidade).toBe('questao');
    });
});

describe('pausa com volta marcada', () => {
    const pausas = [{ inicio: TER, fim: QUI }];
    it('é folga para as metas, para as presas e para o ciclo', () => {
        const { metas } = replanejarMetas(
            [meta('a', SEG), meta('b', TER), meta('presa', SEG, { data_planejada: QUA, presa: true })], horas(60), SEG, null, pausas
        );
        expect(metas.map(m => m.data_planejada)).toEqual([SEG, '2026-03-20', QUI]);
        const atividades = preencherComCiclo({
            metas: [], ciclo: ciclo('A'), disciplinas: [materia('A', 3)], minutosPorDia: horas(60), limiteTeoria: null, hoje: SEG, ate: QUI, pausas,
        });
        expect(atividades.map(a => a.data)).toEqual([SEG, QUI]);
    });
});

describe('dias de reposição', () => {
    it('lê a lista escrita pela pessoa, em ordem e sem repetir', () => {
        expect(lerDias('8, 1 e 5')).toEqual([1, 5, 8]);
        expect(lerDias('30;30 60')).toEqual([30, 60]);
    });

    it('recusa o que não é um dia de 1 a 365 e listas longas demais', () => {
        for (const texto of ['', '0', '366', '1,5', '1, dois', '2.5', '1 2 3 4 5 6 7']) {
            expect(lerDias(texto)).toEqual(texto === '1,5' ? [1, 5] : null);
        }
    });

    it('usa o padrão no que falta ou não vale', () => {
        expect(lerReposicao(undefined)).toEqual({ questoes: [1, 5, 8], revisoes: [30, 60] });
        expect(lerReposicao({ questoes: [2, 7], revisoes: 'x' })).toEqual({ questoes: [2, 7], revisoes: [30, 60] });
        expect(lerReposicao({ questoes: [] })).toEqual({ questoes: [1, 5, 8], revisoes: [30, 60] });
    });
});

it('a ordem escolhida pela pessoa vale mais que o número do título', () => {
    const { topicos } = materia('A', 3);
    expect(ordenarAssuntos(topicos).map(t => t.id)).toEqual(['A-1', 'A-2', 'A-3']);
    expect(ordenarAssuntos(topicos.map((t, i) => ({ ...t, ordem: 3 - i }))).map(t => t.id)).toEqual(['A-3', 'A-2', 'A-1']);
});
