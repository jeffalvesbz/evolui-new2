import { supabase } from './supabaseClient';

export interface Convite {
    nome: string;
    orgao: string | null;
    data_prova: string | null;
    materias: number;
    semanas: number;
    ja_entrou: boolean;
}

/** Andamento do aluno em totais; o mentor não vê os registros um a um. */
export interface AlunoCargo {
    id: string;
    nome: string;
    /** Segunda-feira da semana 1 */
    inicio: string;
    entrou_em: string;
    versao_recebida: number;
    pausado_desde: string | null;
    ultimo_estudo: string | null;
    minutos_semana: number;
    metas_concluidas: number;
    metas_atrasadas: number;
    questoes: number;
    acertos: number;
}

export interface RecadoEnviado {
    id: string;
    /** null = todos os alunos */
    aluno_id: string | null;
    texto: string;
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
    const { data, error } = await db.rpc('acompanhar_alunos', { p_cargo: cargoId });
    if (error) throw error;
    return data.map((aluno: AlunoCargo) => ({ ...aluno, nome: aluno.nome || 'Sem nome' }));
};

export const listarRecados = async (cargoId: string): Promise<RecadoEnviado[]> => {
    const { data, error } = await db
        .from('recados')
        .select('id, aluno_id, texto, created_at')
        .eq('cargo_id', cargoId)
        .order('created_at', { ascending: false })
        .limit(30);
    if (error) throw error;
    return data;
};

export const enviarRecado = async (cargoId: string, alunoId: string | null, texto: string): Promise<RecadoEnviado> => {
    const { data, error } = await db
        .from('recados')
        .insert({ cargo_id: cargoId, aluno_id: alunoId, texto })
        .select('id, aluno_id, texto, created_at')
        .single();
    if (error) throw error;
    return data;
};

export const excluirRecado = async (id: string): Promise<void> => {
    const { error } = await db.from('recados').delete().eq('id', id);
    if (error) throw error;
};
