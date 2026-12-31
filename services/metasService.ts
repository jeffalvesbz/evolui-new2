import { supabase } from './supabaseClient';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { SEM_CADERNOS, type Cadernos, type MetaDiaria, type NovaMeta } from '../utils/metasDiarias';
import type { MetaEtapa } from '../utils/progressoEtapas';
import { tipoDa, type TipoDeEstudo } from '../utils/resumos';

// types/supabase.ts é um placeholder e não descreve esta tabela.
const tabela = () => (supabase as any).from('metas_diarias');

const getUserId = async (): Promise<string> => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user.id) throw new Error('Usuário não autenticado.');
    return data.session.user.id;
};

/** Pendentes de qualquer data e tudo que foi marcado ou concluído da semana atual em diante. */
export const getMetas = async (studyPlanId: string, segunda: string): Promise<MetaDiaria[]> => {
    const pagina = 1000;
    const metas: MetaDiaria[] = [];
    for (let inicio = 0; ; inicio += pagina) {
        const { data, error } = await tabela()
            .select('*')
            .eq('study_plan_id', studyPlanId)
            .or(`status.eq.pendente,data_original.gte.${segunda},data_conclusao.gte.${segunda}`)
            .order('data_original')
            .order('ordem')
            .order('id')
            .range(inicio, inicio + pagina - 1);
        if (error) throw error;
        metas.push(...data);
        if (data.length < pagina) return metas;
    }
};

/** Cadernos que o mentor ligou aos assuntos. Vazio quando o plano não veio de um cargo. */
export const getCadernos = async (studyPlanId: string): Promise<Cadernos> => {
    const { data, error } = await (supabase as any).rpc('cadernos_do_plano', { p_plano: studyPlanId });
    if (error) throw error;
    return data?.links ? data : SEM_CADERNOS;
};

/** Metas que saíram da fila quando a etapa ou o assunto foi desligado. */
export const getMetasDesligadas = async (studyPlanId: string, topicoIds: string[]): Promise<MetaDiaria[]> => {
    if (topicoIds.length === 0) return [];
    const { data, error } = await tabela()
        .select('*')
        .eq('study_plan_id', studyPlanId)
        .eq('status', 'cancelada')
        .eq('efeitos->>desligada', 'true');
    if (error) throw error;
    const ids = new Set(topicoIds);
    return data.filter((m: MetaDiaria) => m.topico_id && ids.has(m.topico_id));
};

/** Devolve o que a pessoa tirou da semana e solta o que ela prendeu em um dia. */
export const desfazerMudancasNaSemana = async (studyPlanId: string): Promise<void> => {
    const { error } = await tabela()
        .update({ status: 'pendente', efeitos: null })
        .eq('study_plan_id', studyPlanId)
        .eq('status', 'cancelada')
        .or('efeitos->>removida.eq.true,efeitos->>desligada.eq.true');
    if (error) throw error;
    const { error: erroPresas } = await tabela()
        .update({ presa: false })
        .eq('study_plan_id', studyPlanId)
        .eq('status', 'pendente')
        .eq('presa', true);
    if (erroPresas) throw erroPresas;
};

/** Metas de questões e de revisão do plano inteiro, para o progresso por etapa. */
export const getMetasEtapas = async (studyPlanId: string): Promise<MetaEtapa[]> => {
    const pagina = 1000;
    const metas: MetaEtapa[] = [];
    for (let inicio = 0; ; inicio += pagina) {
        const { data, error } = await tabela()
            .select('topico_id, modalidade, status')
            .eq('study_plan_id', studyPlanId)
            .in('modalidade', ['questao', 'revisao'])
            .in('status', ['pendente', 'concluida'])
            .order('id')
            .range(inicio, inicio + pagina - 1);
        if (error) throw error;
        metas.push(...data);
        if (data.length < pagina) return metas;
    }
};

/** De que tipo foi cada sessão que veio de uma atividade do plano, desde o começo. */
export const getTiposDasSessoes = async (studyPlanId: string): Promise<Map<string, TipoDeEstudo>> => {
    const pagina = 1000;
    const tipos = new Map<string, TipoDeEstudo>();
    for (let inicio = 0; ; inicio += pagina) {
        const { data, error } = await tabela()
            .select('sessao_id, modalidade')
            .eq('study_plan_id', studyPlanId)
            .eq('status', 'concluida')
            .order('id')
            .range(inicio, inicio + pagina - 1);
        if (error) throw error;
        for (const { sessao_id, modalidade } of data) if (sessao_id) tipos.set(sessao_id, tipoDa(modalidade));
        if (data.length < pagina) return tipos;
    }
};

/** Itens da trilha que já viraram meta (ex.: em outra aba) são ignorados. */
export const createMetas = async (metas: Array<NovaMeta & { id?: string }>): Promise<MetaDiaria[]> => {
    if (metas.length === 0) return [];
    const userId = await getUserId();
    const { data, error } = await tabela()
        .upsert(metas.map(m => ({ ...m, user_id: userId })), {
            onConflict: 'study_plan_id,chave_origem',
            ignoreDuplicates: true,
        })
        .select();
    if (error) throw error;
    return data;
};

/** Só altera a meta se ela ainda estiver no status esperado. Retorna null se não estiver. */
export const updateMeta = async (
    id: string,
    updates: Partial<MetaDiaria>,
    statusEsperado: MetaDiaria['status'] = 'pendente'
): Promise<MetaDiaria | null> => {
    const { data, error } = await tabela()
        .update(updates)
        .eq('id', id)
        .eq('status', statusEsperado)
        .select()
        .maybeSingle();
    if (error) throw error;
    return data;
};

/** O planejamento foi gravado por outra aba ou aparelho antes deste. */
export class PlanejamentoMudou extends Error {}

/**
 * Grava datas, metas novas do ciclo e a posição dele de uma vez: ou muda tudo, ou nada.
 * A posição só anda se ainda for `ciclo.de`.
 */
export const gravarPlanejamento = async (
    studyPlanId: string,
    alteradas: MetaDiaria[],
    novas: Array<NovaMeta & { id: string }> = [],
    ciclo: { id: string; de: number; para: number } | null = null
): Promise<void> => {
    if (alteradas.length === 0 && novas.length === 0) return;
    const { error } = await (supabase as any).rpc('gravar_planejamento', {
        p_plano: studyPlanId,
        p_datas: alteradas.map(m => ({ id: m.id, data_planejada: m.data_planejada, presa: !!m.presa })),
        p_novas: novas,
        p_ciclo: ciclo?.id ?? null,
        p_de: ciclo?.de ?? 0,
        p_para: ciclo?.para ?? 0,
    });
    if (!error) return;
    // 23505: outra aba já pôs um destes assuntos na fila
    if (error.hint === 'recarregar' || error.code === '23505') throw new PlanejamentoMudou();
    // Banco ainda sem a migração do motor: grava como antes, uma data por vez
    if (error.code === 'PGRST202' && novas.length === 0) {
        await Promise.all(alteradas.map(m => updateMeta(m.id, { data_planejada: m.data_planejada })));
        return;
    }
    throw error;
};

/** Conclui as metas cuja revisão já foi feita na tela de revisões. */
export const concluirMetasRevisadas = async (metas: MetaDiaria[]): Promise<MetaDiaria[]> => {
    const comRevisao = metas.filter(m => m.status === 'pendente' && m.revisao_id);
    if (comRevisao.length === 0) return metas;
    const { data, error } = await (supabase as any)
        .from('revisoes')
        .select('id, data_conclusao')
        .in('id', comRevisao.map(m => m.revisao_id))
        .eq('status', 'concluida');
    if (error) throw error;
    const feitas = new Map<string, string | null>(data.map((r: any) => [r.id, r.data_conclusao]));
    return Promise.all(
        metas.map(async meta => {
            if (meta.status !== 'pendente' || !meta.revisao_id || !feitas.has(meta.revisao_id)) return meta;
            const quando = feitas.get(meta.revisao_id);
            const salva = await updateMeta(meta.id, {
                status: 'concluida',
                data_conclusao: getSaoPauloDateISO(quando ? new Date(quando) : new Date()),
                efeitos: { revisaoConcluida: true },
            });
            return salva ?? meta;
        })
    );
};

/** Regrava metas que já existem, todas de uma vez: ou muda tudo, ou não muda nada. */
export const regravarMetas = async (metas: MetaDiaria[]): Promise<void> => {
    if (metas.length === 0) return;
    const { error } = await tabela().upsert(metas, { onConflict: 'id' });
    if (error) throw error;
};

export const updateStatusMetas = async (
    ids: string[],
    de: MetaDiaria['status'],
    updates: Partial<MetaDiaria>
): Promise<void> => {
    if (ids.length === 0) return;
    const { error } = await tabela().update(updates).in('id', ids).eq('status', de);
    if (error) throw error;
};

/** Metas concluídas nunca são apagadas por aqui. */
export const deleteMetasPendentes = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return;
    const { error } = await tabela().delete().in('id', ids).eq('status', 'pendente');
    if (error) throw error;
};

export const deleteMetasDaRevisao = async (revisaoId: string): Promise<void> => {
    const { error } = await tabela().delete().eq('revisao_id', revisaoId).eq('status', 'pendente');
    if (error) throw error;
};
