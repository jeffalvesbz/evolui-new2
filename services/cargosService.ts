import { supabase } from './supabaseClient';
import type { PlanoEnviado } from '../utils/atualizacaoPlano';
import { lerPlano, novaMateria, planoVazio, type PlanoCargo } from '../utils/planoCargo';

export interface DadosCargo {
    nome: string;
    orgao: string | null;
    banca: string | null;
    data_prova: string | null;
}

export interface Cargo extends DadosCargo {
    id: string;
    plano: PlanoCargo;
    revisao: number;
    /** null = convite desligado */
    codigo_convite: string | null;
    /** O que os alunos receberam por último; null = nunca enviado */
    plano_publicado: PlanoEnviado | null;
    versao: number;
    publicado_em: string | null;
    updated_at: string;
}

/** O que a tela do cargo grava. */
export type MudancasCargo = Partial<DadosCargo> &
    Partial<Pick<Cargo, 'plano' | 'codigo_convite' | 'plano_publicado' | 'versao' | 'publicado_em'>>;

export interface EditalPronto {
    id: string;
    nome: string;
    cargo: string | null;
}

/** Outra aba ou pessoa gravou o cargo depois que ele foi aberto aqui. */
export class CargoDesatualizadoError extends Error {}

// types/supabase.ts não descreve estas tabelas.
const db = supabase as any;

const paraCargo = (linha: any): Cargo => ({
    ...linha,
    plano: lerPlano(linha.plano),
    plano_publicado: linha.plano_publicado
        ? { ...lerPlano(linha.plano_publicado), dataProva: linha.plano_publicado.dataProva ?? null }
        : null,
});

export const listarCargos = async (): Promise<Cargo[]> => {
    const { data, error } = await db.from('cargos').select('*').order('nome');
    if (error) throw error;
    return data.map(paraCargo);
};

export const buscarCargo = async (id: string): Promise<Cargo | null> => {
    const { data, error } = await db.from('cargos').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? paraCargo(data) : null;
};

export const criarCargo = async (dados: DadosCargo, plano: PlanoCargo): Promise<Cargo> => {
    const { data, error } = await db.from('cargos').insert({ ...dados, plano }).select().single();
    if (error) throw error;
    return paraCargo(data);
};

/** Só grava se ninguém gravou desde `revisao`. Devolve a nova revisão. */
export const salvarCargo = async (
    id: string,
    revisao: number,
    mudancas: MudancasCargo
): Promise<number> => {
    const { data, error } = await db
        .from('cargos')
        .update({ ...mudancas, revisao: revisao + 1, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('revisao', revisao)
        .select('revisao')
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new CargoDesatualizadoError();
    return data.revisao;
};

export const excluirCargo = async (id: string): Promise<void> => {
    const { error } = await db.from('cargos').delete().eq('id', id);
    if (error) throw error;
};

export const listarEditaisProntos = async (): Promise<EditalPronto[]> => {
    const { data, error } = await db.from('editais_default').select('id, nome, cargo').order('nome');
    if (error) throw error;
    return data;
};

/** Copia matérias e assuntos de um edital pronto. Mudar o plano depois não altera o edital. */
export const planoDoEdital = async (editalId: string): Promise<PlanoCargo> => {
    const { data, error } = await db
        .from('disciplinas_default')
        .select('nome, ordem, topicos_default(nome, ordem)')
        .eq('edital_default_id', editalId)
        .order('ordem');
    if (error) throw error;
    return {
        ...planoVazio(),
        materias: data.map((d: any) =>
            novaMateria(
                d.nome,
                [...d.topicos_default].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)).map(t => t.nome)
            )
        ),
    };
};
