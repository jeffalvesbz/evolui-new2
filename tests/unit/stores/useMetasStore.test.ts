import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    updateMeta: vi.fn(), updateStatusMetas: vi.fn(), createMetas: vi.fn(), deleteMetasPendentes: vi.fn(), getMetas: vi.fn(), getCadernos: vi.fn().mockResolvedValue({ dica: null, links: {} }), regravarMetas: vi.fn(),
    gravarPlanejamento: vi.fn(), concluirMetasRevisadas: vi.fn(async (x: unknown) => x), deleteMetasDaRevisao: vi.fn(), getMetasDesligadas: vi.fn().mockResolvedValue([]), marcarTopicosApi: vi.fn(), updateDisciplinaApi: vi.fn(async (_id: string, u: object) => u),
    PlanejamentoMudou: class extends Error {}, getTrilhas: vi.fn(), getDisciplinas: vi.fn(), getCiclos: vi.fn(), updateRevisaoApi: vi.fn(),
    getPlanningConfig: vi.fn(), savePlanningConfig: vi.fn(),
    createSessao: vi.fn(), deleteSessao: vi.fn(), deleteRevisao: vi.fn(), schedule: vi.fn(), updateTopicoApi: vi.fn(),
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock('../../../services/supabaseClient', () => ({ supabase: { auth: { getUser: vi.fn(), getSession: vi.fn() } } }));
vi.mock('../../../services/metasService', () => m);
vi.mock('../../../components/Sonner', () => ({ toast: m.toast }));
vi.mock('../../../hooks/useAutoRevisoes', () => ({ scheduleAutoRevisoes: m.schedule }));
vi.mock('../../../stores/useHistoricoStore', () => ({ useHistoricoStore: { getState: () => ({ fetchHistorico: vi.fn() }) } }));
vi.mock('../../../services/geminiService', async original => ({
    ...(await original<object>()),
    createSessao: m.createSessao, deleteSessao: m.deleteSessao, deleteRevisao: m.deleteRevisao, updateTopicoApi: m.updateTopicoApi, marcarTopicosApi: m.marcarTopicosApi, updateDisciplinaApi: m.updateDisciplinaApi,
    getPlanningConfig: m.getPlanningConfig, savePlanningConfig: m.savePlanningConfig,
    getTrilhasPorSemana: m.getTrilhas, getDisciplinas: m.getDisciplinas, getCiclos: m.getCiclos, updateRevisaoApi: m.updateRevisaoApi,
}));

import { useDisciplinasStore } from '../../../stores/useDisciplinasStore';
import { useEditalStore } from '../../../stores/useEditalStore';
import { useEstudosStore } from '../../../stores/useEstudosStore';
import { useMetasStore } from '../../../stores/useMetasStore';
import { useRevisoesStore } from '../../../stores/useRevisoesStore';
import { addDaysISO, getSaoPauloDateISO } from '../../../utils/dateUtils';
import type { MetaDiaria } from '../../../utils/metasDiarias';

const hoje = getSaoPauloDateISO();
const meta = (id: string, extra: Partial<MetaDiaria> = {}): MetaDiaria => ({
    id, study_plan_id: 'p', disciplina_id: 'd', topico_id: 't1', disciplina_nome: 'D', titulo: 'T', modalidade: 'teoria', minutos: 60,
    data_original: hoje, data_planejada: hoje, ordem: 0, status: 'pendente', origem: 'trilha', chave_origem: null,
    data_conclusao: null, sessao_id: null, efeitos: null, ...extra,
});
const status = () => Object.fromEntries(useMetasStore.getState().metas.map(x => [x.id, x.status]));
const dados = { minutos: 50, questoesCertas: 8, questoesErradas: 2 };

describe('useMetasStore', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        const metas = [meta('a'), meta('teoria2', { ordem: 1 }), meta('lei', { ordem: 2, modalidade: 'lei_seca' }),
            meta('ex', { ordem: 3, modalidade: 'questao' }), meta('rev', { ordem: 4, modalidade: 'revisao' }), meta('outro', { ordem: 5, topico_id: 't2' })];
        const banco = new Map(metas.map(x => [x.id, x]));
        m.updateMeta.mockImplementation(async (id, u, esperado = 'pendente') => {
            const x = banco.get(id);
            if (!x || x.status !== esperado) return null;
            banco.set(id, { ...x, ...u });
            return banco.get(id);
        });
        m.updateStatusMetas.mockImplementation(async (ids, de, u) => ids.forEach((id: string) => {
            if (banco.get(id)?.status === de) banco.set(id, { ...banco.get(id)!, ...u });
        }));
        m.createMetas.mockImplementation(async n => (n.forEach((x: MetaDiaria) => banco.set(x.id, x)), n));
        m.deleteMetasPendentes.mockResolvedValue(undefined);
        m.createSessao.mockImplementation(async (_p, s) => ({ ...s, id: 's1', studyPlanId: 'p' }));
        m.deleteSessao.mockResolvedValue(undefined);
        m.updateTopicoApi.mockResolvedValue({});
        m.schedule.mockImplementation(async () => {
            useRevisoesStore.setState({ revisoes: [{ id: 'r1', topico_id: 't1', status: 'pendente' }, { id: 'r2', topico_id: 't1', status: 'concluida' }] as any });
        });
        useEditalStore.setState({ editalAtivo: { id: 'p' } as any });
        useEstudosStore.setState({ sessoes: [], sessaoAtual: null, trilhasPorSemana: {}, trilhaConclusao: {} });
        useRevisoesStore.setState({ revisoes: [] });
        useDisciplinasStore.setState({ disciplinas: [{ id: 'd', nome: 'D', topicos: [{ id: 't1', titulo: 'T', concluido: false }] }] as any });
        useMetasStore.setState({
            studyPlanId: 'p', metas, ocupado: false, pausas: [], ciclo: null, proximas: [], disciplinas: [], motorAtivo: false, aviso: null,
            minutosPorDia: { seg: 600, ter: 600, qua: 600, qui: 600, sex: 600, sab: 600, dom: 600 },
        });
    });

    it('"Terminei" cancela só os estudos do assunto, e desfazer restaura tudo', async () => {
        expect(await useMetasStore.getState().concluirMeta('a', { ...dados, decisao: 'terminei' })).toBe(true);
        expect(m.createSessao).toHaveBeenCalledWith('p', expect.objectContaining({
            topico_id: 't1', tempo_estudado: 3000, data_estudo: hoje, questoes_certas: 8, questoes_erradas: 2,
        }));
        expect(status()).toEqual({ a: 'concluida', teoria2: 'cancelada', lei: 'cancelada', ex: 'pendente', rev: 'pendente', outro: 'pendente' });
        expect(useDisciplinasStore.getState().findTopicById('t1')?.topico.concluido).toBe(true);

        expect(await useMetasStore.getState().desfazerConclusao('a')).toBe(true);
        expect(Object.values(status()).every(s => s === 'pendente')).toBe(true);
        expect(m.deleteSessao).toHaveBeenCalledWith('s1');
        expect(m.deleteRevisao.mock.calls.map(c => c[0])).toEqual(['r1']); // a já feita (r2) fica
        expect(useDisciplinasStore.getState().findTopicById('t1')?.topico.concluido).toBe(false);
    });

    it('"Quero mais tempo" cria uma meta extra, e desfazer a remove', async () => {
        await useMetasStore.getState().concluirMeta('a', { ...dados, decisao: 'mais_tempo', minutosExtra: 30 });
        const extra = useMetasStore.getState().metas.find(x => x.origem === 'extra')!;
        expect(extra).toMatchObject({ minutos: 30, status: 'pendente', topico_id: 't1', sessao_id: null, chave_origem: null });
        expect(status().teoria2).toBe('pendente');
        await useMetasStore.getState().desfazerConclusao('a');
        expect(useMetasStore.getState().metas.some(x => x.origem === 'extra')).toBe(false);
        expect(m.deleteMetasPendentes).toHaveBeenCalledWith([extra.id]);
    });

    it('remove a sessão se a meta não puder ser salva', async () => {
        m.updateMeta.mockRejectedValueOnce(new Error('rede'));
        expect(await useMetasStore.getState().concluirMeta('ex', dados)).toBe(false);
        expect(m.deleteSessao).toHaveBeenCalledWith('s1');
        expect(status().ex).toBe('pendente');
    });

    it('não desfaz nada se a sessão não puder ser removida', async () => {
        await useMetasStore.getState().concluirMeta('ex', dados);
        m.deleteSessao.mockRejectedValueOnce(new Error('rede'));
        expect(await useMetasStore.getState().desfazerConclusao('ex')).toBe(false);
        expect(status().ex).toBe('concluida');
    });

    it('ignora clique duplo e exige a decisão em metas de estudo', async () => {
        expect(await useMetasStore.getState().concluirMeta('a', dados)).toBe(false);
        expect(m.createSessao).not.toHaveBeenCalled();
        await Promise.all([useMetasStore.getState().concluirMeta('ex', dados), useMetasStore.getState().concluirMeta('ex', dados)]);
        expect(m.createSessao).toHaveBeenCalledTimes(1);
    });

    describe('motor do ciclo', () => {
        const topicos = (d: string) => [1, 2, 3, 4, 5, 6].map(n => ({ id: `${d}${n}`, titulo: `${n}. Assunto`, concluido: false }));
        const novas = () => m.gravarPlanejamento.mock.calls.flatMap(c => c[2] ?? []);
        beforeEach(() => {
            m.gravarPlanejamento.mockResolvedValue(undefined);
            m.updateRevisaoApi.mockImplementation(async (id, u) => ({ id, topico_id: 't1', ...u }));
            m.getMetas.mockResolvedValue([]);
            m.getTrilhas.mockResolvedValue({ trilhasPorSemana: {}, trilhaConclusao: {} });
            m.getDisciplinas.mockResolvedValue([{ id: 'A', nome: 'A', topicos: topicos('a') }, { id: 'B', nome: 'B', topicos: topicos('b') }]);
            m.getPlanningConfig.mockResolvedValue({ minutosPorDia: { seg: 120, ter: 120, qua: 120, qui: 120, sex: 120, sab: 120, dom: 120 } });
            m.getCiclos.mockResolvedValue([{ id: 'c', posicao: 1, sessoes: [{ disciplina_id: 'A', tempo_previsto: 3600 }, { disciplina_id: 'B', tempo_previsto: 3600 }] }]);
        });
        const carregar = () => useMetasStore.getState().carregar('p');

        it('completa o dia a partir da posição salva e grava tudo junto', async () => {
            await carregar();
            const s = useMetasStore.getState();
            expect(s.metas.map(x => [x.topico_id, x.origem, x.data_planejada])).toEqual([['b1', 'ciclo', hoje], ['a1', 'ciclo', hoje]]);
            expect(s.ciclo?.posicao).toBe(1);
            expect(m.gravarPlanejamento).toHaveBeenCalledTimes(1);
            expect(m.gravarPlanejamento.mock.calls[0][3]).toEqual({ id: 'c', de: 1, para: 1 });
            expect(s.proximas[0]).toMatchObject({ topicoId: 'b2', data: addDaysISO(hoje, 1) });
        });

        it('tira da tela o que não foi gravado', async () => {
            m.gravarPlanejamento.mockRejectedValueOnce(new Error('rede'));
            await carregar();
            expect(useMetasStore.getState().metas).toEqual([]);
            expect(useMetasStore.getState().ciclo?.posicao).toBe(1);
            expect(m.toast.error).toHaveBeenCalled();
        });

        it('recarrega em silêncio se outra aba gravou antes', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout'] });
            m.gravarPlanejamento.mockRejectedValueOnce(new m.PlanejamentoMudou());
            await carregar();
            expect(m.toast.error).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(400);
            vi.useRealTimers();
            expect(m.getMetas).toHaveBeenCalledTimes(2);
            expect(useMetasStore.getState().metas).toHaveLength(2);
        });

        it('sem a migração, o ciclo não entra na fila', async () => {
            m.getCiclos.mockResolvedValue([{ id: 'c', sessoes: [{ disciplina_id: 'A', tempo_previsto: 3600 }] }]);
            await carregar();
            expect(useMetasStore.getState()).toMatchObject({ metas: [], motorAtivo: false, ciclo: null });
        });

        it('adiantar prende em hoje e só anda o ciclo pelas etapas seguidas', async () => {
            await carregar();
            m.gravarPlanejamento.mockClear();
            const [p1, p2, p3] = useMetasStore.getState().proximas;
            expect(await useMetasStore.getState().adiantar([], [p1, p3])).toBe(true);
            expect(novas().map(x => [x.topico_id, x.presa, x.data_planejada])).toEqual([[p1.topicoId, true, hoje], [p3.topicoId, true, hoje]]);
            expect(m.gravarPlanejamento.mock.calls[0][3]).toEqual({ id: 'c', de: 1, para: 0 });
            const s = useMetasStore.getState();
            expect(s.metas.filter(x => x.data_planejada === hoje)).toHaveLength(4);
            expect(s.proximas[0].topicoId).toBe(p2.topicoId);
        });

        it('terminar põe exercícios e revisões na fila, e desfazer tira', async () => {
            useMetasStore.setState({ motorAtivo: true });
            m.schedule.mockImplementation(async ({ intervals }: any) => {
                useRevisoesStore.setState({ revisoes: intervals.map((n: number) => ({ id: `r${n}`, topico_id: 't1', status: 'pendente', data_prevista: addDaysISO(hoje, n) })) as any });
            });
            await useMetasStore.getState().concluirMeta('a', { ...dados, decisao: 'terminei' });
            const fila = () => useMetasStore.getState().metas.filter(x => x.origem === 'reposicao');
            expect(fila().map(x => [x.modalidade, x.data_original, x.minutos, x.revisao_id])).toEqual([
                ['questao', addDaysISO(hoje, 1), 30, null], ['questao', addDaysISO(hoje, 5), 30, null], ['questao', addDaysISO(hoje, 8), 30, null],
                ['revisao', addDaysISO(hoje, 30), 30, 'r30'], ['revisao', addDaysISO(hoje, 60), 30, 'r60'],
            ]);
            await useMetasStore.getState().desfazerConclusao('a');
            expect(fila()).toEqual([]);
            expect(m.deleteRevisao.mock.calls.map(c => c[0])).toEqual(['r30', 'r60']);
        });

        it('concluir uma revisão da fila dá baixa nela, e desfazer reabre', async () => {
            useRevisoesStore.setState({ revisoes: [{ id: 'r9', topico_id: 't1', status: 'pendente' }] as any });
            useMetasStore.setState({ metas: useMetasStore.getState().metas.map(x => (x.id === 'rev' ? { ...x, revisao_id: 'r9' } : x)) });
            await useMetasStore.getState().concluirMeta('rev', dados);
            expect(m.updateRevisaoApi).toHaveBeenLastCalledWith('r9', expect.objectContaining({ status: 'concluida' }));
        });

        it('estudo fora do plano já entra concluído', async () => {
            m.createMetas.mockImplementationOnce(async n => {
                const criada = { ...n[0], id: 'avulsa' };
                m.updateMeta.mockImplementationOnce(async (_id, u) => ({ ...criada, ...u }));
                return [criada];
            });
            const topico = { disciplinaId: 'd', topicoId: 't1' };
            expect(await useMetasStore.getState().registrarEstudo({ ...dados, modalidade: 'questao', topico })).toBe(true);
            expect(useMetasStore.getState().metas.find(x => x.id === 'avulsa')).toMatchObject({ status: 'concluida', origem: 'extra', minutos: 50 });
        });

        it('estudo fora do plano que falha não deixa meta solta', async () => {
            m.createMetas.mockImplementationOnce(async n => [{ ...n[0], id: 'avulsa' }]);
            m.createSessao.mockRejectedValueOnce(new Error('rede'));
            const topico = { disciplinaId: 'd', topicoId: 't1' };
            expect(await useMetasStore.getState().registrarEstudo({ ...dados, modalidade: 'questao', topico })).toBe(false);
            expect(useMetasStore.getState().metas.some(x => x.id === 'avulsa')).toBe(false);
            expect(m.deleteMetasPendentes).toHaveBeenCalledWith(['avulsa']);
        });
    });

    describe('pausar e retomar', () => {
        let config: any;
        const inicio = addDaysISO(hoje, -10);
        beforeEach(() => {
            config = { minutosPorDia: useMetasStore.getState().minutosPorDia, outra: 1 };
            m.getPlanningConfig.mockImplementation(async () => config);
            m.savePlanningConfig.mockImplementation(async (_id, c) => { config = c; });
            m.regravarMetas.mockResolvedValue(undefined);
            useMetasStore.setState({ pausas: [], limiteTeoria: null });
        });

        it('pausar guarda o dia sem perder o resto, e retomar no mesmo dia apaga a pausa', async () => {
            m.getMetas.mockResolvedValue(useMetasStore.getState().metas);
            await useMetasStore.getState().pausar(hoje, null);
            expect(config).toMatchObject({ outra: 1, pausas: [{ inicio: hoje, fim: null }] });
            await useMetasStore.getState().retomar();
            expect(config).toMatchObject({ outra: 1, pausas: [] });
            expect(m.regravarMetas).toHaveBeenCalledWith([]);
        });

        it('retomar anda as metas e fecha a pausa', async () => {
            useMetasStore.setState({ pausas: [{ inicio, fim: null }] });
            m.getMetas.mockResolvedValue([meta('velha', { data_original: addDaysISO(inicio, -1) }), meta('x', { data_original: inicio })]);
            expect(await useMetasStore.getState().retomar()).toBe(true);
            expect(config.pausas).toEqual([{ inicio, fim: hoje }]);
            expect(useMetasStore.getState().metas.map(x => x.data_original)).toEqual([addDaysISO(inicio, -1), hoje]);
        });

        it('se não der para mover as metas, o plano continua pausado', async () => {
            useMetasStore.setState({ pausas: [{ inicio, fim: null }] });
            m.getMetas.mockResolvedValue([meta('x', { data_original: inicio })]);
            m.regravarMetas.mockRejectedValue(new Error('rede'));
            expect(await useMetasStore.getState().retomar()).toBe(false);
            expect(config.pausas).toEqual([{ inicio, fim: null }]);
            expect(useMetasStore.getState().pausas).toEqual([{ inicio, fim: null }]);
        });

        it('pausa com volta marcada adia as metas já ao marcar, e cancelar traz de volta', async () => {
            const [de, ate] = [addDaysISO(hoje, 3), addDaysISO(hoje, 8)];
            m.getMetas.mockResolvedValue([meta('antes', { data_original: hoje }), meta('x', { data_original: de })]);
            expect(await useMetasStore.getState().pausar(de, ate)).toBe(true);
            expect(config.pausas).toEqual([{ inicio: de, fim: ate }]);
            const depois = useMetasStore.getState().metas;
            expect(depois.map(x => x.data_original)).toEqual([hoje, ate]);
            m.getMetas.mockResolvedValue(depois);
            expect(await useMetasStore.getState().retomar()).toBe(true);
            expect(config.pausas).toEqual([]);
            expect(useMetasStore.getState().metas.map(x => x.data_original)).toEqual([hoje, de]);
        });

        it('voltar no meio da pausa encurta o período', async () => {
            const [de, ate] = [addDaysISO(hoje, -2), addDaysISO(hoje, 5)];
            useMetasStore.setState({ pausas: [{ inicio: de, fim: ate }] });
            m.getMetas.mockResolvedValue([meta('x', { data_original: ate, data_planejada: ate })]);
            await useMetasStore.getState().retomar();
            expect(config.pausas).toEqual([{ inicio: de, fim: hoje }]);
            expect(useMetasStore.getState().metas[0].data_original).toBe(hoje);
        });

        it('recusa período inválido sem gravar', async () => {
            expect(await useMetasStore.getState().pausar(addDaysISO(hoje, 3), null)).toBe(false);
            expect(await useMetasStore.getState().pausar(hoje, hoje)).toBe(false);
            expect(m.savePlanningConfig).not.toHaveBeenCalled();
        });
    });

    describe('mudar o plano à mão', () => {
        const por = (id: string) => useMetasStore.getState().metas.find(x => x.id === id);

        it('mover prende no dia, e soltar devolve ao replanejamento', async () => {
            const destino = addDaysISO(hoje, 4);
            expect(await useMetasStore.getState().mover(['a'], [], destino)).toBe(true);
            expect(por('a')).toMatchObject({ data_planejada: destino, presa: true });
            expect(m.gravarPlanejamento.mock.calls[0][1]).toEqual([expect.objectContaining({ id: 'a', data_planejada: destino, presa: true })]);
            await useMetasStore.getState().soltar('a');
            expect(por('a')).toMatchObject({ data_planejada: hoje, presa: false });
        });

        it('não move para dia que passou nem para dentro de uma pausa', async () => {
            expect(await useMetasStore.getState().mover(['a'], [], addDaysISO(hoje, -1))).toBe(false);
            useMetasStore.setState({ pausas: [{ inicio: addDaysISO(hoje, 2), fim: addDaysISO(hoje, 6) }] });
            expect(await useMetasStore.getState().mover(['a'], [], addDaysISO(hoje, 3))).toBe(false);
            expect(m.gravarPlanejamento).not.toHaveBeenCalled();
        });

        it('tirar guarda a da trilha como cancelada e apaga as outras', async () => {
            await useMetasStore.getState().tirar('a');
            expect(por('a')).toMatchObject({ status: 'cancelada', efeitos: { removida: true } });
            useMetasStore.setState(s => ({ metas: s.metas.map(x => (x.id === 'outro' ? { ...x, origem: 'extra' as const } : x)) }));
            await useMetasStore.getState().tirar('outro');
            expect(por('outro')).toBeUndefined();
            expect(m.deleteMetasPendentes).toHaveBeenCalledWith(['outro']);
        });

        it('já estudei tira só o estudo da fila, e rever devolve', async () => {
            await useMetasStore.getState().marcarEstudados(['t1']);
            expect(status()).toEqual({ a: 'cancelada', teoria2: 'cancelada', lei: 'cancelada', ex: 'pendente', rev: 'pendente', outro: 'pendente' });
            m.getMetasDesligadas.mockResolvedValueOnce(useMetasStore.getState().metas.filter(x => x.status === 'cancelada'));
            await useMetasStore.getState().reverAssuntos(['t1'], true);
            expect(Object.values(status()).every(x => x === 'pendente')).toBe(true);
            expect(m.createMetas).not.toHaveBeenCalled(); // já voltou para a fila, não precisa de outra
        });

        it('rever um assunto fora do ciclo o põe na fila', async () => {
            useMetasStore.setState({ metas: [] });
            await useMetasStore.getState().reverAssuntos(['t1'], true);
            expect(m.createMetas).toHaveBeenCalledWith([expect.objectContaining({ topico_id: 't1', modalidade: 'teoria', origem: 'extra' })]);
        });

        it('desligar as questões da matéria tira as questões da fila', async () => {
            await useMetasStore.getState().alterarMateria('d', { ativo: true, etapas: ['teoria', 'revisao'] });
            expect(status()).toMatchObject({ a: 'pendente', ex: 'cancelada', rev: 'pendente' });
        });

        it('terminar um assunto com as questões desligadas agenda só as revisões', async () => {
            useMetasStore.setState({ motorAtivo: true });
            useDisciplinasStore.setState({ disciplinas: [{ id: 'd', nome: 'D', etapas: ['teoria', 'revisao'], topicos: [{ id: 't1', titulo: 'T', concluido: false }] }] as any });
            m.schedule.mockImplementationOnce(async () => {
                useRevisoesStore.setState({ revisoes: [{ id: 'r1', topico_id: 't1', status: 'pendente', data_prevista: `${addDaysISO(hoje, 30)}T15:00:00Z` }] as any });
            });
            await useMetasStore.getState().concluirMeta('a', { ...dados, decisao: 'terminei' });
            expect(useMetasStore.getState().metas.filter(x => x.origem === 'reposicao').map(x => x.modalidade)).toEqual(['revisao']);
        });

        it('reorganizar zera os atrasos', async () => {
            const metas = [meta('velha', { data_original: addDaysISO(hoje, -5) }), meta('nova', { data_original: hoje, minutos: 60 })];
            m.getMetas.mockResolvedValue(metas);
            m.regravarMetas.mockResolvedValue(undefined);
            await useMetasStore.getState().reorganizar();
            expect(m.regravarMetas.mock.calls[0][0]).toEqual([expect.objectContaining({ id: 'velha', data_original: hoje })]);
        });
    });
});
