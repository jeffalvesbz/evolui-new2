import { describe, expect, it } from 'vitest';
import type { Disciplina, SessaoEstudo } from '../../../types';
import { getSaoPauloDateISO } from '../../../utils/dateUtils';
import {
    MetaDiaria, MinutosPorDia, adiarPelaPausa, calcularAcertos, getDiaSemana, getSegundaISO, replanejarMetas, sincronizarComTrilha, orientacaoDaMeta
} from '../../../utils/metasDiarias';

// 2026-03-16 é uma segunda-feira
const SEG = '2026-03-16', TER = '2026-03-17', QUA = '2026-03-18', QUI = '2026-03-19', SEX = '2026-03-20';
const horas = (m: Partial<MinutosPorDia> = {}): MinutosPorDia =>
    ({ seg: 120, ter: 120, qua: 120, qui: 120, sex: 120, sab: 0, dom: 0, ...m });
const meta = (id: string, data: string, extra: Partial<MetaDiaria> = {}): MetaDiaria => ({
    id, study_plan_id: 'p', disciplina_id: 'd', topico_id: `t-${id}`, disciplina_nome: 'Direito', titulo: id,
    modalidade: 'teoria', minutos: 60, data_original: data, data_planejada: data, ordem: 0, status: 'pendente',
    origem: 'trilha', chave_origem: null, data_conclusao: null, sessao_id: null, efeitos: null, ...extra,
});
const datas = (metas: MetaDiaria[]) => Object.fromEntries(metas.map(m => [m.id, m.data_planejada]));

describe('replanejarMetas', () => {
    it('nunca muda metas concluídas nem canceladas', () => {
        const metas = [
            meta('feita', '2026-03-10', { status: 'concluida', data_conclusao: '2026-03-10' }),
            meta('cancelada', '2026-03-10', { status: 'cancelada' }),
            meta('a', '2026-03-10'),
        ];
        const r = replanejarMetas(metas, horas(), SEG).metas;
        expect(r[0]).toBe(metas[0]);
        expect(r[1]).toBe(metas[1]);
        expect(r[2].data_planejada).toBe(SEG);
    });

    it('coloca as atrasadas primeiro e empurra as do dia', () => {
        const r = replanejarMetas(
            [meta('hoje', SEG), meta('velha', '2026-03-12'), meta('velha2', '2026-03-13')], horas(), SEG
        ).metas;
        expect(datas(r)).toEqual({ velha: SEG, velha2: SEG, hoje: TER });
    });

    it('respeita os minutos de cada dia e trata zero como folga', () => {
        const r = replanejarMetas(
            ['a', 'b', 'c', 'd'].map((id, ordem) => meta(id, SEG, { ordem })), horas({ seg: 60, ter: 0, qua: 120 }), SEG
        ).metas;
        expect(datas(r)).toEqual({ a: SEG, b: QUA, c: QUA, d: QUI });
    });

    it('tira meta de um dia de folga', () => {
        expect(datas(replanejarMetas([meta('a', '2026-03-21')], horas(), SEG).metas)).toEqual({ a: '2026-03-23' });
    });

    it('não adianta metas futuras', () => {
        expect(datas(replanejarMetas([meta('a', QUI)], horas(), SEG).metas)).toEqual({ a: QUI });
    });

    it('conta o que já foi concluído hoje no limite do dia', () => {
        const feita = meta('feita', SEG, { status: 'concluida', data_conclusao: SEG, minutos: 90 });
        expect(datas(replanejarMetas([feita, meta('a', SEG)], horas(), SEG).metas).a).toBe(TER);
    });

    it('põe a meta maior que qualquer dia sozinha no dia de maior capacidade', () => {
        const r = replanejarMetas(
            [meta('grande', SEG, { minutos: 300 }), meta('a', SEG, { ordem: 1 }), meta('b', QUA)],
            horas({ qua: 180 }), SEG
        ).metas;
        expect(datas(r)).toEqual({ grande: QUA, a: SEG, b: QUI });
    });

    it('não replaneja e pede as horas quando todos os dias têm zero', () => {
        const metas = [meta('a', '2026-03-10')];
        const zero = horas({ seg: 0, ter: 0, qua: 0, qui: 0, sex: 0 });
        expect(replanejarMetas(metas, zero, SEG)).toEqual({ metas, precisaHoras: true });
        expect(replanejarMetas(metas, null, SEG)).toEqual({ metas, precisaHoras: true });
    });

    it('rodar duas vezes dá o mesmo resultado, em cenários variados', () => {
        let semente = 7;
        const rnd = (n: number) => (semente = (semente * 1103515245 + 12345) % 2147483648) % n;
        for (let caso = 0; caso < 300; caso++) {
            const m = horas({ seg: rnd(4) * 45, ter: rnd(4) * 60, qua: rnd(3) * 90, qui: 30 + rnd(200), sab: rnd(2) * 240 });
            const metas = Array.from({ length: 1 + rnd(25) }, (_, i) =>
                meta(`m${i}`, `2026-03-${String(9 + rnd(18)).padStart(2, '0')}`, {
                    minutos: 10 + rnd(300), ordem: rnd(4),
                    ...(rnd(5) === 0 ? { status: 'concluida' as const, data_conclusao: SEG } : {}),
                }));
            const uma = replanejarMetas(metas, m, SEG);
            const duas = replanejarMetas(uma.metas, m, SEG);
            expect(duas).toEqual(uma);

            const max = Math.max(...Object.values(m));
            const porDia = new Map<string, MetaDiaria[]>();
            uma.metas.filter(x => x.status === 'pendente').forEach(x => {
                expect(x.data_planejada >= SEG).toBe(true);
                porDia.set(x.data_planejada, [...(porDia.get(x.data_planejada) ?? []), x]);
            });
            porDia.forEach((lista, dia) => {
                const cap = m[getDiaSemana(dia)];
                if (lista.some(x => x.minutos > max)) {
                    expect(lista).toHaveLength(1);
                    expect(cap).toBe(max);
                } else expect(lista.reduce((s, x) => s + x.minutos, 0)).toBeLessThanOrEqual(cap);
            });
        }
    });

    it('não altera as metas recebidas', () => {
        const metas = [meta('b', SEG), meta('a', '2026-03-10')];
        const copia = structuredClone(metas);
        replanejarMetas(metas, horas(), SEG);
        expect(metas).toEqual(copia);
    });
});

describe('datas', () => {
    it('usa America/Sao_Paulo e não UTC', () => {
        expect(getSaoPauloDateISO(new Date('2026-03-17T02:30:00Z'))).toBe(SEG);
        expect(getSaoPauloDateISO(new Date('2026-03-17T03:00:00Z'))).toBe(TER);
    });
    it('a semana começa na segunda', () => {
        expect(getSegundaISO('2026-03-22')).toBe(SEG);
        expect(getSegundaISO(SEG)).toBe(SEG);
        expect(getSegundaISO('2026-01-01')).toBe('2025-12-29');
    });
});

describe('sincronizarComTrilha', () => {
    const topico = (id: string, titulo: string, concluido = false) =>
        ({ id, titulo, concluido, nivelDificuldade: 'médio', ultimaRevisao: null, proximaRevisao: null });
    const disciplinas = [{
        id: 'd1', nome: 'Português', progresso: 0, anotacoes: '', studyPlanId: 'p',
        topicos: [topico('t1', '1.2 Crase'), topico('t2', 'Verbos', true)],
    }] as unknown as Disciplina[];
    const vazia = { seg: [], ter: [], qua: [], qui: [], sex: [], sab: [], dom: [] };
    const rodar = (trilhas: any, extra: any = {}) => sincronizarComTrilha({
        studyPlanId: 'p', trilhas, trilhaConclusao: {}, disciplinas, metas: [], hoje: QUA, ...extra,
    });
    const ia = (o: object) => JSON.stringify({ id: 'ia-1', titulo: 'crase', disciplinaId: 'PORTUGUES', type: 'questao', duracaoEstimada: 45, ...o });

    it('gera metas de tópicos manuais e da IA', () => {
        const { novas } = rodar({ [SEG]: { ...vazia, seg: ['t1', 't2', 'apagado'], qui: [ia({})] } });
        expect(novas.map(n => [n.topico_id, n.modalidade, n.minutos, n.data_original])).toEqual([
            ['t1', 'teoria', 60, SEG], ['t2', 'revisao', 30, SEG], ['t1', 'questao', 45, QUI],
        ]);
    });
    it('mantém sem tópico o item da IA que não existe no edital', () => {
        const [n] = rodar({ [SEG]: { ...vazia, sex: [ia({ titulo: 'Outro', disciplinaId: 'Física', type: 'x' })] } }).novas;
        expect(n).toMatchObject({ topico_id: null, disciplina_id: null, disciplina_nome: 'Física', modalidade: 'teoria', data_original: SEX });
    });
    it('junta as dicas e os links do mentor por assunto, sem repetir nem aceitar link inseguro', () => {
        const link = 'https://exemplo.com/aula';
        const { materiais } = rodar({ [SEG]: { ...vazia, seg: [ia({ topicoId: 't1', dica: 'Leia', link })], qui: [ia({ id: 'b', topicoId: 't1', dica: 'Leia', link }), ia({ id: 'c', topicoId: 't1', link: 'javascript:alert(1)' })] } });
        expect(materiais).toEqual({ t1: { dicas: ['Leia'], links: [link] } });
    });
    it('usa o tópico e a orientação copiados do plano do mentor', () => {
        const item = ia({ titulo: 'Nome mudou', topicoId: 't1', dica: 'Leia antes', link: 'javascript:alert(1)' });
        const { novas, orientacoes } = rodar({ [SEG]: { ...vazia, qui: [item, ia({ id: 'ia-2' })] } });
        expect(novas[0].topico_id).toBe('t1');
        expect(orientacoes).toEqual({ [`${SEG}|qui|ia-1|0`]: { dica: 'Leia antes' } });
    });
    it('ignora semanas passadas, itens já marcados e itens já gerados', () => {
        expect(rodar({ '2026-03-09': { ...vazia, seg: ['t1'] } }).novas).toEqual([]);
        expect(rodar({ [SEG]: { ...vazia, seg: ['t1'] } }, { trilhaConclusao: { [`${SEG}-seg-t1`]: true } }).novas).toEqual([]);
        expect(rodar({ [SEG]: { ...vazia, seg: ['t1'] } }, { metas: [meta('x', SEG, { chave_origem: `${SEG}|seg|t1|0` })] }).novas).toEqual([]);
    });
    it('diferencia o mesmo tópico repetido no dia', () => {
        expect(rodar({ [SEG]: { ...vazia, seg: ['t1', 't1'] } }).novas.map(n => n.chave_origem)).toEqual([`${SEG}|seg|t1|0`, `${SEG}|seg|t1|1`]);
    });
    it('remove só pendentes que saíram da trilha', () => {
        const chave = `${SEG}|seg|t1|0`;
        const metas = [meta('p', SEG, { chave_origem: chave }), meta('c', SEG, { chave_origem: chave, status: 'concluida' }), meta('extra', SEG)];
        expect(rodar({ [SEG]: vazia }, { metas }).removerIds).toEqual(['p']);
        expect(rodar({}, { metas }).removerIds).toEqual([]);
    });
    it('reconhece o que foi marcado na tela da trilha', () => {
        const metas = [meta('p', SEG, { chave_origem: `${SEG}|seg|t1|0` })];
        expect(rodar({ [SEG]: { ...vazia, seg: ['t1'] } }, { metas, trilhaConclusao: { [`${SEG}-seg-t1`]: true } }).concluirIds).toEqual(['p']);
    });
});

it('calcula o % de acertos do tópico', () => {
    const s = (topico_id: string, c?: number, e?: number) => ({ topico_id, questoes_certas: c, questoes_erradas: e }) as SessaoEstudo;
    expect(calcularAcertos([s('a', 7, 3), s('a', 1, 1), s('b', 0, 9), s('a')], 'a')).toBe(67);
    expect(calcularAcertos([s('a')], 'a')).toBeNull();
    expect(calcularAcertos([], null)).toBeNull();
});

describe('limite de matérias de teoria por dia', () => {
    const datasCom = (metas: MetaDiaria[], limite: number | null) => datas(replanejarMetas(metas, horas({ seg: 300, ter: 300 }), SEG, limite).metas);
    const metas = [
        meta('a1', SEG, { disciplina_id: 'A' }), meta('b1', SEG, { disciplina_id: 'B', ordem: 1, modalidade: 'lei_seca' }),
        meta('a2', SEG, { disciplina_id: 'A', ordem: 2 }), meta('c-questao', SEG, { disciplina_id: 'C', ordem: 3, modalidade: 'questao' }),
    ];

    it('passa a teoria da matéria excedente para o próximo dia, sem limitar questões nem a mesma matéria', () => {
        expect(datasCom(metas, null)).toEqual({ a1: SEG, b1: SEG, a2: SEG, 'c-questao': SEG });
        expect(datasCom(metas, 1)).toEqual({ a1: SEG, b1: TER, a2: SEG, 'c-questao': SEG });
        expect(datasCom(metas, 2)).toEqual({ a1: SEG, b1: SEG, a2: SEG, 'c-questao': SEG });
    });

    it('conta a teoria já concluída no dia', () => {
        const feita = meta('feita', SEG, { disciplina_id: 'Z', status: 'concluida', data_conclusao: SEG });
        expect(datasCom([feita, meta('a1', SEG, { disciplina_id: 'A' })], 1).a1).toBe(TER);
    });

    it('rodar de novo dá o mesmo resultado', () => {
        const uma = replanejarMetas(metas, horas(), SEG, 1).metas;
        expect(replanejarMetas(uma, horas(), SEG, 1).metas).toEqual(uma);
    });
});

describe('adiarPelaPausa', () => {
    it('anda só as pendentes marcadas a partir da pausa', () => {
        const metas = [meta('atrasada', '2026-03-13'), meta('seg', SEG), meta('sex', SEX), meta('feita', SEG, { status: 'concluida' })];
        const r = adiarPelaPausa(metas, SEG, '2026-03-26');
        expect(Object.fromEntries(r.map(m => [m.id, m.data_original]))).toEqual({ seg: '2026-03-26', sex: '2026-03-30' });
    });
    it('retomar no mesmo dia não muda nada', () => expect(adiarPelaPausa([meta('a', SEG)], SEG, SEG)).toEqual([]));
});

describe('orientacaoDaMeta', () => {
    const cadernos = { dica: 'Padrão', links: { t1: 'https://tec.com/t1', d1: 'https://tec.com/d1', ruim: 'javascript:alert(1)' } };
    const questao = { modalidade: 'questao' as const, topico_id: 't1' as string | null, disciplina_id: 'd1' };

    it('usa o caderno do assunto e, sem ele, o da matéria', () => {
        expect(orientacaoDaMeta(questao, undefined, cadernos)).toMatchObject({ caderno: 'https://tec.com/t1', dica: 'Padrão' });
        expect(orientacaoDaMeta({ ...questao, topico_id: 't2' }, undefined, cadernos).caderno).toBe('https://tec.com/d1');
        expect(orientacaoDaMeta({ ...questao, topico_id: null }, undefined, cadernos).caderno).toBe('https://tec.com/d1');
    });
    it('a dica da atividade vence a padrão e o link repetido some', () => {
        expect(orientacaoDaMeta(questao, { dica: 'Própria', link: 'https://tec.com/t1' }, cadernos))
            .toEqual({ caderno: 'https://tec.com/t1', dica: 'Própria', link: undefined });
    });
    it('só aparece em questões, e nunca com link perigoso', () => {
        expect(orientacaoDaMeta({ ...questao, modalidade: 'teoria' }, undefined, cadernos)).toEqual({});
        expect(orientacaoDaMeta({ ...questao, topico_id: 'ruim' }, undefined, cadernos).caderno).toBeUndefined();
    });
    it('sem caderno, a dica padrão não aparece', () => {
        expect(orientacaoDaMeta({ ...questao, topico_id: 'x', disciplina_id: 'y' }, undefined, cadernos).dica).toBeUndefined();
    });
});
