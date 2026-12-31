import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    updateMeta: vi.fn(), updateStatusMetas: vi.fn(), createMetas: vi.fn(), deleteMetasPendentes: vi.fn(), getMetas: vi.fn(), getCadernos: vi.fn().mockResolvedValue({ dica: null, links: {} }), regravarMetas: vi.fn(),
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
    createSessao: m.createSessao, deleteSessao: m.deleteSessao, deleteRevisao: m.deleteRevisao, updateTopicoApi: m.updateTopicoApi,
    getPlanningConfig: m.getPlanningConfig, savePlanningConfig: m.savePlanningConfig,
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
            studyPlanId: 'p', metas, ocupado: false,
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
            await useMetasStore.getState().pausar();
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
    });
});
