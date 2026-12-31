import { supabase } from './supabaseClient';
import type { MudancasPlano, PlanoEnviado } from '../utils/atualizacaoPlano';
import { lerPlano } from '../utils/planoCargo';

export interface Recado {
    id: string;
    texto: string;
    criadoEm: string;
    novo: boolean;
}

export interface Mentoria {
    cargo: string;
    versao: number;
    versaoRecebida: number;
    /** Mais recentes primeiro */
    recados: Recado[];
}

export interface PlanoDoMentor {
    versao: number;
    recebido: PlanoEnviado;
    atual: PlanoEnviado;
    ids: Record<string, string>;
    inicio: string;
}

// types/supabase.ts não descreve estas funções.
const db = supabase as any;

const paraEnviado = (json: any): PlanoEnviado => ({ ...lerPlano(json), dataProva: json?.dataProva ?? null });

/** null = o plano não veio de um cargo. */
export const getMentoria = async (planoId: string): Promise<Mentoria | null> => {
    const { data, error } = await db.rpc('mentoria_do_plano', { p_plano: planoId });
    if (error) throw error;
    return data?.cargo ? data : null;
};

export const getPlanoDoMentor = async (planoId: string): Promise<PlanoDoMentor> => {
    const { data, error } = await db.rpc('plano_do_mentor', { p_plano: planoId });
    if (error) throw error;
    if (!data) throw new Error('Este plano não veio de um mentor.');
    return { ...data, recebido: paraEnviado(data.recebido), atual: paraEnviado(data.atual) };
};

export const aplicarPlanoDoMentor = async (planoId: string, versao: number, mudancas: MudancasPlano): Promise<void> => {
    const { error } = await db.rpc('aplicar_plano_do_mentor', { p_plano: planoId, p_versao: versao, p_mudancas: mudancas });
    if (error) throw error;
};

export const marcarRecadosVistos = async (planoId: string, ate: string): Promise<void> => {
    const { error } = await db.rpc('marcar_recados_vistos', { p_plano: planoId, p_ate: ate });
    if (error) throw error;
};
