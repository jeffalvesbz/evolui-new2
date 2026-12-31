import { supabase } from './supabaseClient';
import { SEM_CADERNOS, type Cadernos, type MetaDiaria, type NovaMeta } from '../utils/metasDiarias';
import type { MetaEtapa } from '../utils/progressoEtapas';

// types/supabase.ts é um placeholder e não descreve esta tabela.
const tabela = () => (supabase as any).from('metas_diarias');

const getUserId = async (): Promise<string> => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user.id) throw new Error('Usuário não autenticado.');
    return data.session.user.id;
};

/** Pendentes de qualquer data, tudo da semana atual em diante e o que foi concluído hoje. */
export const getMetas = async (studyPlanId: string, segunda: string, hoje: string): Promise<MetaDiaria[]> => {
    const pagina = 1000;
    const metas: MetaDiaria[] = [];
    for (let inicio = 0; ; inicio += pagina) {
        const { data, error } = await tabela()
            .select('*')
            .eq('study_plan_id', studyPlanId)
            .or(`status.eq.pendente,data_original.gte.${segunda},data_conclusao.gte.${hoje}`)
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
