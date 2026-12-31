import { supabase } from './supabaseClient';

export interface Convite {
    nome: string;
    orgao: string | null;
    data_prova: string | null;
    materias: number;
    semanas: number;
    ja_entrou: boolean;
}

export interface AlunoCargo {
    id: string;
    nome: string;
    /** Segunda-feira da semana 1 */
    inicio: string;
    created_at: string;
}

// types/supabase.ts não descreve estas tabelas e funções.
const db = supabase as any;

/** null = código errado ou desligado pelo mentor. */
export const verConvite = async (codigo: string): Promise<Convite | null> => {
    const { data, error } = await db.rpc('ver_convite', { p_codigo: codigo });
    if (error) throw error;
    return data[0] ?? null;
};

/** Copia o plano geral para a conta de quem chamou. Devolve o id do plano do aluno. */
export const entrarNoCargo = async (codigo: string, estaSemana: boolean): Promise<string> => {
    const { data, error } = await db.rpc('entrar_no_cargo', { p_codigo: codigo, p_esta_semana: estaSemana });
    if (error) throw error;
    return data;
};

export const listarAlunos = async (cargoId: string): Promise<AlunoCargo[]> => {
    const { data, error } = await db
        .from('cargo_alunos')
        .select('id, inicio, created_at, profiles(name)')
        .eq('cargo_id', cargoId)
        .order('created_at');
    if (error) throw error;
    return data.map(({ profiles, ...aluno }: any) => ({ ...aluno, nome: profiles?.name || 'Sem nome' }));
};
