

import { supabase } from './supabaseClient';
import { Flashcard, User, StudyPlan, Disciplina, Topico, SessaoEstudo, Ciclo, SessaoCiclo, Revisao, CadernoErro, Friendship, FriendRequest, NivelDificuldade, Simulation } from '../types';
import { subDays } from 'date-fns';

// --- Helper para obter o user_id ---
const getUserId = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user.id) throw new Error("Usuário não autenticado.");
    return data.session.user.id;
}

// --- Helper para garantir que o perfil existe ---
const ensureProfileExists = async (userId: string) => {
    // Verifica se o perfil existe
    const { data: profile, error: selectError } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('user_id', userId)
        .single();

    // Se o perfil não existe (PGRST116 = no rows returned), cria ele
    if (selectError && selectError.code === 'PGRST116') {
        const { data: user, error: userError } = await supabase.auth.getUser();

        if (userError) {
            console.error('Erro ao obter dados do usuário:', userError);
            throw new Error('Erro ao obter dados do usuário autenticado. Tente fazer logout e login novamente.');
        }

        if (user?.user) {
            const { error: insertError } = await supabase
                .from('profiles')
                .insert({
                    user_id: userId,
                    name: user.user.user_metadata?.name || user.user.email || 'Usuário',
                    email: user.user.email || '',
                    xp_total: 0,
                    current_streak_days: 0,
                    best_streak_days: 0,
                    has_seen_onboarding: false
                } as any);

            if (insertError) {
                console.error('Erro ao criar perfil:', insertError);

                // Mensagens de erro mais específicas
                if (insertError.code === '23505' || insertError.message?.includes('duplicate') || insertError.message?.includes('unique')) {
                    // Perfil já existe (race condition), tudo bem - não precisa fazer nada
                    return;
                } else if (insertError.message?.includes('permission denied') || insertError.message?.includes('row-level security')) {
                    throw new Error('Erro ao criar perfil: permissão negada. Verifique as políticas RLS no banco de dados.');
                } else if (insertError.code === '23503') {
                    throw new Error('Erro ao criar perfil: referência inválida. Verifique se o usuário existe no sistema de autenticação.');
                }

                throw new Error(`Não foi possível criar o perfil do usuário: ${insertError.message || 'Erro desconhecido'}. Tente fazer logout e login novamente.`);
            }
        } else {
            throw new Error('Usuário não encontrado na autenticação. Tente fazer logout e login novamente.');
        }
    } else if (selectError && selectError.code !== 'PGRST116') {
        // Outro erro além de "não encontrado"
        console.error('Erro ao verificar perfil:', selectError);

        // Mensagens de erro mais específicas
        if (selectError.message?.includes('permission denied') || selectError.message?.includes('row-level security')) {
            throw new Error('Erro ao verificar perfil: permissão negada. Verifique as políticas RLS no banco de dados.');
        } else if (selectError.code === 'PGRST301' || selectError.message?.includes('JWT')) {
            throw new Error('Erro ao verificar perfil: sessão expirada. Tente fazer logout e login novamente.');
        }

        throw new Error(`Erro ao verificar perfil do usuário: ${selectError.message || selectError.code || 'Erro desconhecido'}`);
    }
}

// --- Helper para calcular nível ---

// --- AUTH SERVICE ---
export const login = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
};

export const signup = async (email, password, name) => {
    const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                name: name,
            }
        }
    });
    if (error) throw error;
}


// --- DATA SERVICES ---

// StudyPlans (Editais)
export const getStudyPlans = async () => {
    const userId = await getUserId();
    const { data, error } = await supabase.from('study_plans').select('*').eq('user_id', userId);
    if (error) throw error;
    return data;
};
export const createStudyPlan = async (studyPlanData: Omit<StudyPlan, 'id'>) => {
    const userId = await getUserId();

    // Garante que o perfil existe antes de criar o study_plan
    // Isso evita erro 409 (foreign key constraint violation)
    await ensureProfileExists(userId);

    // FIX: Cast data to any to bypass 'never' type issue.
    const { data, error } = await supabase.from('study_plans').insert({ ...studyPlanData, user_id: userId } as any).select().single();
    if (error) {
        console.error('Erro ao criar study_plan:', error);
        throw error;
    }
    return data;
};
export const updateStudyPlanApi = async (id: string, updates: Partial<StudyPlan>) => {
    // FIX: Cast data to any to bypass 'never' type issue.
    const { data, error } = await supabase.from('study_plans').update(updates as any).eq('id', id).select().single();
    if (error) throw error;
    return data;
};
export const deleteStudyPlan = async (id: string) => {
    const { error } = await supabase.from('study_plans').delete().eq('id', id);
    if (error) throw error;
};

// Planejamento e Trilha Semanal
export const saveTrilhaSemanal = async (studyPlanId: string, trilha: any) => {
    const { data, error } = await supabase
        .from('study_plans')
        .update({ trilha_semanal: trilha } as any)
        .eq('id', studyPlanId)
        .select()
        .single();
    if (error) throw error;
    return data;
};

export const getTrilhaSemanal = async (studyPlanId: string) => {
    const { data, error } = await supabase
        .from('study_plans')
        .select('trilha_semanal')
        .eq('id', studyPlanId)
        .single();
    if (error) throw error;
    return (data as any)?.trilha_semanal || null;
};

// Salvar trilhas por semana e estado de conclusão
export const saveTrilhasPorSemana = async (
    studyPlanId: string,
    trilhasPorSemana: Record<string, any>,
    trilhaConclusao: Record<string, boolean>
) => {
    try {
        const { data, error } = await supabase
            .from('study_plans')
            .update({
                trilhas_por_semana: trilhasPorSemana,
                trilha_conclusao: trilhaConclusao
            } as any)
            .eq('id', studyPlanId)
            .select()
            .single();

        if (error) {
            // Se for erro de coluna não encontrada, tentar usar trilha_semanal como fallback
            if (error.code === '42703' || error.message?.includes('column')) {
                console.warn("Colunas novas não existem, usando trilha_semanal como fallback");
                // Pegar a primeira trilha (semana atual) ou criar objeto com todas
                const weekKey = Object.keys(trilhasPorSemana)[0];
                const trilhaAtual = weekKey ? trilhasPorSemana[weekKey] : { seg: [], ter: [], qua: [], qui: [], sex: [], sab: [], dom: [] };

                const { data: fallbackData, error: fallbackError } = await supabase
                    .from('study_plans')
                    .update({ trilha_semanal: trilhaAtual } as any)
                    .eq('id', studyPlanId)
                    .select()
                    .single();

                if (fallbackError) throw fallbackError;
                return fallbackData;
            }
            throw error;
        }
        return data;
    } catch (error: any) {
        console.error("Erro ao salvar trilhas:", error);
        throw error;
    }
};

export const getTrilhasPorSemana = async (studyPlanId: string) => {
    const { data, error } = await supabase
        .from('study_plans')
        .select('trilhas_por_semana, trilha_conclusao')
        .eq('id', studyPlanId)
        .single();

    // Se der erro de coluna não encontrada, retorna vazio (colunas podem não existir ainda)
    if (error) {
        if (error.code === '42703' || error.message?.includes('column')) {
            console.warn("Colunas trilhas_por_semana ou trilha_conclusao não existem no banco. Retornando valores vazios.");
            return {
                trilhasPorSemana: {},
                trilhaConclusao: {}
            };
        }
        throw error;
    }

    return {
        trilhasPorSemana: (data as any)?.trilhas_por_semana || {},
        trilhaConclusao: (data as any)?.trilha_conclusao || {}
    };
};

export const savePlanningConfig = async (studyPlanId: string, planningConfig: any) => {
    const { data, error } = await supabase
        .from('study_plans')
        .update({ planning_config: planningConfig } as any)
        .eq('id', studyPlanId)
        .select()
        .single();
    if (error) throw error;
    return data;
};

export const getPlanningConfig = async (studyPlanId: string) => {
    const { data, error } = await supabase
        .from('study_plans')
        .select('planning_config')
        .eq('id', studyPlanId)
        .single();
    if (error) throw error;
    return (data as any)?.planning_config || null;
};

// Disciplinas (with nested topicos)
// ✅ Corrigido: Parâmetro renomeado de `editalId` para `studyPlanId` para consistência.
export const getDisciplinas = async (studyPlanId: string): Promise<Disciplina[]> => {
    const { data, error } = await supabase
        .from('disciplinas')
        .select('*, topicos(*)')
        .eq('study_plan_id', studyPlanId);
    if (error) throw error;

    // Manual mapping to fix snake_case from DB to camelCase for the app
    const disciplinesWithMappedTopics = data.map((d: any) => {
        if (!d.topicos) {
            return d;
        }
        const mappedTopics = d.topicos.map((t: any) => {
            const { nivel_dificuldade, ultima_revisao, proxima_revisao, ...rest } = t;
            return {
                ...rest,
                nivelDificuldade: nivel_dificuldade,
                ultimaRevisao: ultima_revisao,
                proximaRevisao: proxima_revisao,
            };
        });
        return { ...d, topicos: mappedTopics };
    });

    return disciplinesWithMappedTopics as any as Disciplina[];
};
// ✅ Corrigido: Parâmetro renomeado de `editalId` para `studyPlanId` para consistência.
export const createDisciplina = async (studyPlanId: string, disciplinaData: Omit<Disciplina, 'id' | 'progresso' | 'studyPlanId'>) => {
    const userId = await getUserId();
    // Topicos are managed separately now
    const { topicos, is_deck_only, ...rest } = disciplinaData;
    const payload = { ...rest, study_plan_id: studyPlanId, progresso: 0, user_id: userId, is_deck_only: is_deck_only || false };
    // FIX: Cast data to any to bypass 'never' type issue.
    const { data, error } = await supabase.from('disciplinas').insert(payload as any).select().single();
    if (error) throw error;
    // FIX: Cast data to any to allow spread.
    return { ...(data as any), topicos: [] }; // Return with empty topics array
};
export const updateDisciplinaApi = async (id: string, updates: Partial<Disciplina>) => {
    // We only update disciplina's own fields here. Topics are handled by their own functions.
    const { topicos, ...disciplinaUpdates } = updates;
    // FIX: Cast data to any to bypass 'never' type issue.
    const { data, error } = await supabase.from('disciplinas').update(disciplinaUpdates as any).eq('id', id).select().single();
    if (error) throw error;
    return data;
};
export const deleteDisciplina = async (id: string) => {
    const { error } = await supabase.from('disciplinas').delete().eq('id', id);
    if (error) throw error;
};

// Tópicos (separate table)
export const createTopico = async (disciplinaId: string, topicoData: Omit<Topico, 'id'>): Promise<Topico> => {
    const userId = await getUserId();
    const { nivelDificuldade, ultimaRevisao, proximaRevisao, ...rest } = topicoData;
    const payload = {
        ...rest,
        disciplina_id: disciplinaId,
        user_id: userId,
        nivel_dificuldade: nivelDificuldade,
        ultima_revisao: ultimaRevisao,
        proxima_revisao: proximaRevisao,
    };

    // FIX: Cast payload to 'any' to resolve Supabase client 'never' type error.
    const { data, error } = await supabase.from('topicos').insert(payload as any).select().single();

    if (error) {
        console.error("Failed to add topico:", error);
        throw error;
    }
    if (!data) throw new Error("Failed to create topic, no data returned.");

    // FIX: Cast data to 'any' to allow destructuring with rest operator, which fails on the inferred 'never' type.
    const { nivel_dificuldade, ultima_revisao, proxima_revisao, ...returnData } = data as any;
    return {
        ...returnData,
        nivelDificuldade: nivel_dificuldade,
        ultimaRevisao: ultima_revisao,
        proximaRevisao: proxima_revisao,
    } as Topico;
};
/** Marca ou desmarca vários assuntos de uma vez. */
export const marcarTopicosApi = async (ids: string[], concluido: boolean): Promise<void> => {
    // Em partes, para o endereço da chamada não passar do limite
    for (let i = 0; i < ids.length; i += 100) {
        const { error } = await (supabase as any).from('topicos').update({ concluido }).in('id', ids.slice(i, i + 100));
        if (error) throw error;
    }
};

/** Liga de novo todas as etapas de todas as matérias e assuntos. */
export const religarEtapas = async (studyPlanId: string): Promise<void> => {
    const padrao = { ativo: true, etapas: null };
    const { data, error } = await (supabase as any).from('disciplinas').update(padrao).eq('study_plan_id', studyPlanId).select('id');
    if (error) throw error;
    if (!data.length) return;
    const { error: erroTopicos } = await (supabase as any).from('topicos').update(padrao).in('disciplina_id', data.map((d: any) => d.id));
    if (erroTopicos) throw erroTopicos;
};

export const updateTopicoApi = async (topicoId: string, updates: Partial<Topico>): Promise<Topico> => {
    const { nivelDificuldade, ultimaRevisao, proximaRevisao, ...restOfUpdates } = updates;
    const payload: { [key: string]: any } = { ...restOfUpdates };

    if (nivelDificuldade !== undefined) {
        payload.nivel_dificuldade = nivelDificuldade;
    }
    if (ultimaRevisao !== undefined) {
        payload.ultima_revisao = ultimaRevisao;
    }
    if (proximaRevisao !== undefined) {
        payload.proxima_revisao = proximaRevisao;
    }

    // FIX: Cast payload to 'any' to resolve Supabase client 'never' type error.
    const { data, error } = await supabase.from('topicos').update(payload as any).eq('id', topicoId).select().single();

    if (error) {
        console.error("Failed to update topico:", error);
        throw error;
    }
    if (!data) throw new Error("Failed to update topic, no data returned.");

    // FIX: Cast data to 'any' to allow destructuring with rest operator, which fails on the inferred 'never' type.
    const { nivel_dificuldade, ultima_revisao, proxima_revisao, ...restOfData } = data as any;
    return {
        ...restOfData,
        nivelDificuldade: nivel_dificuldade,
        ultimaRevisao: ultima_revisao,
        proximaRevisao: proxima_revisao,
    } as Topico;
};
export const deleteTopico = async (id: string) => {
    const { error } = await supabase.from('topicos').delete().eq('id', id);
    if (error) throw error;
};

// --- Custom CRUD for SessaoEstudo ---
const mapSessaoToDb = (sessaoData: Partial<SessaoEstudo>) => {
    // No camelCase fields in SessaoEstudo other than studyPlanId, which is handled separately.
    const { studyPlanId, ...rest } = sessaoData;
    return rest;
};

const mapDbToSessao = (dbData: any): SessaoEstudo => {
    const { study_plan_id, ...rest } = dbData;
    return { ...rest, studyPlanId: study_plan_id } as SessaoEstudo;
};

export const getSessoes = async (studyPlanId: string, limit?: number): Promise<SessaoEstudo[]> => {
    if (!studyPlanId || studyPlanId.trim() === '') {
        throw new Error('studyPlanId é obrigatório para carregar as sessões de estudo.');
    }

    const userId = await getUserId();

    let query = supabase
        .from('sessoes_estudo')
        .select('*, questoes_certas, questoes_erradas, banca, is_cebraspe')
        .eq('study_plan_id', studyPlanId)
        .eq('user_id', userId)
        .order('data_estudo', { ascending: false });

    // Aplicar limite se fornecido
    if (limit) {
        query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as any[]).map(mapDbToSessao);
};
export const createSessao = async (studyPlanId: string, itemData: Omit<SessaoEstudo, 'id' | 'studyPlanId'>): Promise<SessaoEstudo> => {
    const userId = await getUserId();

    // Garantir que o perfil existe antes de criar a sessão
    await ensureProfileExists(userId);

    // Validar campos obrigatórios
    if (!itemData.topico_id) {
        throw new Error('topico_id é obrigatório para criar uma sessão de estudo.');
    }

    if (!itemData.tempo_estudado || itemData.tempo_estudado < 1) {
        throw new Error('tempo_estudado deve ser maior que zero.');
    }

    if (!itemData.data_estudo) {
        throw new Error('data_estudo é obrigatória.');
    }

    // Validar se o tópico existe
    const { data: topicoData, error: topicoError } = await supabase
        .from('topicos')
        .select('id')
        .eq('id', itemData.topico_id)
        .single();

    if (topicoError || !topicoData) {
        console.error("Tópico não encontrado:", topicoError);
        throw new Error('Tópico não encontrado. Verifique se o tópico existe no banco de dados.');
    }

    // Garantir que data_estudo está no formato correto (YYYY-MM-DD)
    let dataEstudo = itemData.data_estudo;
    if (dataEstudo.includes('T')) {
        dataEstudo = dataEstudo.split('T')[0];
    }
    // Garantir que é apenas a data, sem hora
    if (dataEstudo.length > 10) {
        dataEstudo = dataEstudo.substring(0, 10);
    }

    // Criar payload apenas com os campos necessários e no formato correto
    const payload: any = {
        user_id: userId,
        study_plan_id: studyPlanId,
        topico_id: itemData.topico_id,
        tempo_estudado: Math.round(itemData.tempo_estudado), // Garantir que é inteiro
        data_estudo: dataEstudo,
    };

    // Adicionar comentários apenas se existirem
    if (itemData.comentarios !== undefined && itemData.comentarios !== null) {
        payload.comentarios = itemData.comentarios;
    }

    // Adicionar campos de questões se existirem
    if (itemData.questoes_certas !== undefined) payload.questoes_certas = itemData.questoes_certas;
    if (itemData.questoes_erradas !== undefined) payload.questoes_erradas = itemData.questoes_erradas;
    if (itemData.banca !== undefined) payload.banca = itemData.banca;
    if (itemData.is_cebraspe !== undefined) payload.is_cebraspe = itemData.is_cebraspe;

    const { data, error } = await supabase.from('sessoes_estudo').insert(payload as any).select('*').single();
    if (error) {
        console.error("Failed to create session:", error);
        console.error("Payload enviado:", payload);
        // Melhorar mensagem de erro para o usuário
        if (error.code === '23503') {
            throw new Error('Erro ao criar sessão: referência inválida. Verifique se o tópico e o plano de estudo existem.');
        } else if (error.code === '23505') {
            throw new Error('Erro ao criar sessão: sessão duplicada.');
        } else if (error.message?.includes('permission denied') || error.message?.includes('row-level security')) {
            throw new Error('Erro ao criar sessão: permissão negada. Verifique suas permissões no banco de dados.');
        } else if (error.code === 'PGRST116') {
            throw new Error('Erro ao criar sessão: nenhum dado retornado após inserção.');
        } else if (error.message?.includes('invalid input value for enum xp_log_event')) {
            throw new Error('Erro ao criar sessão: o enum xp_log_event no banco de dados não contém o valor necessário. Execute o script fix_xp_log_enum.sql no Supabase para corrigir.');
        }
        throw new Error(`Erro ao criar sessão: ${error.message || 'Erro desconhecido'}`);
    }

    if (!data) {
        throw new Error('Erro ao criar sessão: nenhum dado retornado após inserção.');
    }

    return mapDbToSessao(data);
};
export const updateSessaoApi = async (id: string, updates: Partial<Omit<SessaoEstudo, 'id'>>): Promise<SessaoEstudo> => {
    const payload = mapSessaoToDb(updates);
    const { data, error } = await supabase.from('sessoes_estudo').update(payload as any).eq('id', id).select().single();
    if (error) throw error;
    return mapDbToSessao(data);
};
export const deleteSessao = async (id: string) => {
    const { error } = await supabase.from('sessoes_estudo').delete().eq('id', id);
    if (error) throw error;
};

// --- Custom CRUD for Simulados ---
const mapSimuladoToDb = (simuladoData: Partial<Simulation>) => {
    const { studyPlanId, durationMinutes, isCebraspe, ...rest } = simuladoData as any;

    const dbPayload: any = { ...rest };
    if (durationMinutes !== undefined) dbPayload.duration_minutes = durationMinutes;
    if (isCebraspe !== undefined) dbPayload.is_cebraspe = isCebraspe;

    return dbPayload;
};

const mapDbToSimulado = (dbData: any): Simulation => {
    // O banco pode retornar duration_minutes (snake) ou durationMinutes (camel) dependendo da query/view
    const { study_plan_id, durationMinutes, duration_minutes, isCebraspe, is_cebraspe, ...rest } = dbData;
    return {
        ...rest,
        studyPlanId: study_plan_id,
        duration_minutes: duration_minutes || durationMinutes || 0,
        is_cebraspe: is_cebraspe !== undefined ? is_cebraspe : isCebraspe,
    } as Simulation;
};

export const getSimulados = async (studyPlanId: string): Promise<Simulation[]> => {
    if (!studyPlanId) {
        console.warn("getSimulados: studyPlanId não fornecido, retornando array vazio");
        return [];
    }

    // Verificar se o usuário está autenticado
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        console.warn("getSimulados: usuário não autenticado, retornando array vazio");
        return [];
    }

    try {
        const { data, error } = await supabase
            .from('simulados')
            .select('*')
            .eq('study_plan_id', studyPlanId);

        if (error) {
            // Se for erro 400, pode ser problema de permissões RLS - não lançar erro, apenas retornar vazio
            if (error.code === 'PGRST116' || error.message?.includes('permission denied') || error.message?.includes('row-level security')) {
                console.warn("getSimulados: erro de permissão (RLS) ou tabela não encontrada, retornando array vazio", error.message);
                return [];
            }
            console.error("Erro ao buscar simulados:", error);
            throw error;
        }

        if (!data) {
            return [];
        }

        return (data as any[]).map(mapDbToSimulado);
    } catch (err: any) {
        // Se for erro 400 HTTP, tratar como problema de permissões
        if (err?.status === 400 || err?.code === 'PGRST116') {
            console.warn("getSimulados: erro 400 - problema de permissões ou schema, retornando array vazio");
            return [];
        }
        throw err;
    }
};

export const createSimulado = async (studyPlanId: string, simuladoData: Omit<Simulation, 'id' | 'studyPlanId'>): Promise<Simulation> => {
    const userId = await getUserId();
    const dbPayload: any = mapSimuladoToDb(simuladoData);
    dbPayload.study_plan_id = studyPlanId;
    dbPayload.user_id = userId;

    const { data, error } = await supabase.from('simulados').insert(dbPayload).select().single();
    if (error) throw error;
    return mapDbToSimulado(data);
};

export const updateSimuladoApi = async (id: string, updates: Partial<Omit<Simulation, 'id'>>): Promise<Simulation> => {
    const dbPayload = mapSimuladoToDb(updates);
    const { data, error } = await supabase.from('simulados').update(dbPayload as any).eq('id', id).select().single();
    if (error) throw error;
    return mapDbToSimulado(data);
};

export const deleteSimulado = async (id: string) => {
    const { error } = await supabase.from('simulados').delete().eq('id', id);
    if (error) throw error;
};


// --- Custom CRUD for Revisoes to fix schema mismatch ---
const mapRevisaoToDb = (revisaoData: Partial<Revisao>) => {
    const { disciplinaId, studyPlanId: _plano, ...rest } = revisaoData;
    const dbPayload: any = { ...rest };
    if (disciplinaId !== undefined) {
        dbPayload.disciplina_id = disciplinaId;
    }
    // The other fields like topico_id, data_prevista are already snake_case in the Revisao type
    return dbPayload;
};

const mapDbToRevisao = (dbData: any): Revisao => {
    const { disciplina_id, study_plan_id, ...rest } = dbData;
    return {
        ...rest,
        disciplinaId: disciplina_id,
        studyPlanId: study_plan_id,
    } as Revisao;
};

export const getRevisoes = async (studyPlanId: string): Promise<Revisao[]> => {
    const { data, error } = await supabase
        .from('revisoes')
        .select('*')
        .eq('study_plan_id', studyPlanId);
    if (error) throw error;
    // FIX: Type 'never' cannot be mapped. Cast to any[] first.
    return (data as any[]).map(mapDbToRevisao);
};

export const createRevisao = async (studyPlanId: string, revisaoData: Omit<Revisao, 'id' | 'studyPlanId'>): Promise<Revisao> => {
    const userId = await getUserId();
    const dbPayload = mapRevisaoToDb(revisaoData);
    dbPayload.study_plan_id = studyPlanId;
    dbPayload.user_id = userId;

    const { data, error } = await supabase.from('revisoes').insert(dbPayload).select().single();
    if (error) {
        console.error("Failed to create revisao:", error);
        throw error;
    }
    return mapDbToRevisao(data);
};

export const updateRevisaoApi = async (id: string, updates: Partial<Omit<Revisao, 'id'>>): Promise<Revisao> => {
    const dbPayload = mapRevisaoToDb(updates);

    const { data, error } = await supabase.from('revisoes').update(dbPayload).eq('id', id).select().single();
    if (error) {
        console.error("Failed to update revisao:", error);
        throw error;
    }
    return mapDbToRevisao(data);
};

export const deleteRevisao = async (id: string) => {
    console.log(`[DEBUG] Tentando excluir revisão: ${id}`);
    const { error, count } = await supabase.from('revisoes').delete({ count: 'exact' }).eq('id', id);

    if (error) {
        console.error("[DEBUG] Erro ao excluir revisão:", error);
        throw error;
    }

    console.log(`[DEBUG] Resultado exclusão revisão - Count: ${count}`);

    if (count === 0) {
        console.warn("[DEBUG] Nenhuma revisão foi excluída. Verifique ID e permissões.");
    }
};


// --- Custom CRUD for Caderno de Erros to fix schema mismatch ---
const mapCadernoErroToDb = (erroData: Partial<CadernoErro>) => {
    const dbPayload: any = {};
    if (erroData.assunto !== undefined) dbPayload.assunto = erroData.assunto;
    if (erroData.descricao !== undefined) dbPayload.descricao = erroData.descricao;
    if (erroData.resolvido !== undefined) dbPayload.resolvido = erroData.resolvido;
    if (erroData.data !== undefined) dbPayload.data = erroData.data;
    if (erroData.observacoes !== undefined) dbPayload.observacoes = erroData.observacoes;
    if (erroData.disciplinaId !== undefined) dbPayload.disciplina_id = erroData.disciplinaId;
    if (erroData.topicoId !== undefined) dbPayload.topico_id = erroData.topicoId;
    return dbPayload;
};

export const getErros = async (studyPlanId: string): Promise<CadernoErro[]> => {
    const { data, error } = await supabase
        .from('caderno_erros')
        .select('*, disciplina:disciplinas(nome), topico:topicos(titulo)')
        .eq('study_plan_id', studyPlanId);

    if (error) throw error;

    return (data as any[]).map((e: any) => ({
        ...e,
        disciplina: e.disciplina?.nome || 'Disciplina Desconhecida',
        disciplinaId: e.disciplina_id,
        topicoId: e.topico_id,
        topicoTitulo: e.topico?.titulo || ''
    })) as CadernoErro[];
};

export const createErro = async (studyPlanId: string, erroData: Omit<CadernoErro, 'id' | 'studyPlanId'>): Promise<CadernoErro> => {
    const userId = await getUserId();
    const dbPayload = mapCadernoErroToDb(erroData);

    dbPayload.study_plan_id = studyPlanId;
    dbPayload.user_id = userId;

    if (!dbPayload.disciplina_id) {
        throw new Error("disciplinaId is required to create an error entry.");
    }

    const { data, error } = await supabase.from('caderno_erros').insert(dbPayload).select().single();

    if (error) {
        console.error("Failed to add erro:", error);
        throw error;
    }

    return {
        ...(data as any),
        ...erroData,
        disciplina: erroData.disciplina,
        disciplinaId: data.disciplina_id,
        topicoId: data.topico_id,
        topicoTitulo: erroData.topicoTitulo,
    } as CadernoErro;
};

export const updateErroApi = async (id: string, updates: Partial<Omit<CadernoErro, 'id'>>): Promise<CadernoErro> => {
    const dbPayload = mapCadernoErroToDb(updates);

    const { data, error } = await supabase.from('caderno_erros').update(dbPayload).eq('id', id).select('*, disciplina:disciplinas(nome), topico:topicos(titulo)').single();
    if (error) {
        console.error("Failed to update erro:", error);
        throw error;
    }

    const { disciplina, topico, disciplina_id, topico_id, ...rest } = data as any;

    return {
        ...rest,
        ...updates,
        disciplina: disciplina?.nome || updates.disciplina || 'Disciplina Desconhecida',
        disciplinaId: disciplina_id,
        topicoId: topico_id,
        topicoTitulo: topico?.titulo || updates.topicoTitulo || '',
    } as CadernoErro;
};

export const deleteErro = async (id: string) => {
    const { error } = await supabase.from('caderno_erros').delete().eq('id', id);
    if (error) throw error;
};


// ✅ Corrigido: Funções CRUD para Ciclos movidas para implementações customizadas para lidar com a relação com `sessoes_ciclo`.
export const getCiclos = async (studyPlanId: string): Promise<Ciclo[]> => {
    const { data, error } = await supabase
        .from('ciclos')
        .select('*, sessoes_ciclo(*)')
        .eq('study_plan_id', studyPlanId);

    if (error) throw error;

    return (data || []).map((ciclo: any) => ({
        ...ciclo,
        sessoes: (ciclo.sessoes_ciclo || []).sort((a: any, b: any) => a.ordem - b.ordem)
    })) as any as Ciclo[];
};

export const createCiclo = async (studyPlanId: string, cicloData: Omit<Ciclo, 'id' | 'studyPlanId'>): Promise<Ciclo> => {
    const userId = await getUserId();
    const { sessoes, ...cicloInfo } = cicloData;

    const { data: ciclo, error: cicloError } = await supabase
        .from('ciclos')
        .insert({ ...cicloInfo, user_id: userId, study_plan_id: studyPlanId } as any)
        .select()
        .single();
    if (cicloError) throw cicloError;

    if (sessoes && sessoes.length > 0) {
        const sessoesToInsert = sessoes.map(s => ({
            disciplina_id: s.disciplina_id,
            ordem: s.ordem,
            tempo_previsto: s.tempo_previsto,
            user_id: userId,
            ciclo_id: ciclo.id,
        }));
        const { data: insertedSessoes, error: sessoesError } = await supabase
            .from('sessoes_ciclo')
            .insert(sessoesToInsert as any)
            .select();
        if (sessoesError) throw sessoesError;
        return { ...ciclo, sessoes: (insertedSessoes || []).sort((a: any, b: any) => a.ordem - b.ordem) } as any as Ciclo;
    }

    return { ...ciclo, sessoes: [] } as any as Ciclo;
};

export const updateCicloApi = async (id: string, updates: Partial<Omit<Ciclo, 'id'>>): Promise<Ciclo> => {
    const userId = await getUserId();
    const { sessoes, ...cicloInfo } = updates;

    if (Object.keys(cicloInfo).length > 0) {
        const { error: cicloError } = await supabase
            .from('ciclos')
            .update(cicloInfo as any)
            .eq('id', id);
        if (cicloError) throw cicloError;
    }

    if (sessoes) {
        const { data: antigas, error: erroLeitura } = await supabase.from('sessoes_ciclo').select('id').eq('ciclo_id', id);
        if (erroLeitura) throw erroLeitura;

        if (sessoes.length > 0) {
            const sessoesToInsert = sessoes.map(s => ({
                disciplina_id: s.disciplina_id,
                ordem: s.ordem,
                tempo_previsto: s.tempo_previsto,
                user_id: userId,
                ciclo_id: id,
            }));
            const { error: erroNovas } = await supabase.from('sessoes_ciclo').insert(sessoesToInsert as any);
            if (erroNovas) throw erroNovas;
        }
        // As antigas só saem depois que as novas entraram: uma falha não deixa o ciclo vazio
        if (antigas?.length) {
            const { error: erroAntigas } = await supabase.from('sessoes_ciclo').delete().in('id', antigas.map((s: any) => s.id));
            if (erroAntigas) throw erroAntigas;
        }
    }

    const { data: updatedCiclo, error: fetchError } = await supabase
        .from('ciclos')
        .select('*, sessoes_ciclo(*)')
        .eq('id', id)
        .single();

    if (fetchError) throw fetchError;

    return {
        ...updatedCiclo,
        sessoes: (updatedCiclo.sessoes_ciclo || []).sort((a: any, b: any) => a.ordem - b.ordem)
    } as any as Ciclo;
};

export const deleteCiclo = async (id: string) => {
    // A FK em `sessoes_ciclo` не tem `ON DELETE CASCADE` no schema, então deletamos manualmente.
    await supabase.from('sessoes_ciclo').delete().eq('ciclo_id', id);
    const { error } = await supabase.from('ciclos').delete().eq('id', id);
    if (error) throw error;
};

// --- Custom CRUD for Flashcards ---
const mapDbToFlashcard = (dbData: any): Flashcard => {
    const { due_date, ease_factor, ...rest } = dbData;
    return {
        ...rest,
        dueDate: due_date,
        easeFactor: ease_factor,
    } as Flashcard;
};

const mapFlashcardToDb = (flashcardData: Partial<Flashcard>) => {
    const { dueDate, easeFactor, ...rest } = flashcardData;
    const dbPayload: any = { ...rest };
    if (dueDate !== undefined) dbPayload.due_date = dueDate;
    if (easeFactor !== undefined) dbPayload.ease_factor = easeFactor;
    return dbPayload;
};


// Note: Flashcards are linked to topics, not study plans directly.
export const getFlashcards = async (topicId: string): Promise<Flashcard[]> => {
    // Validar que topicId não seja vazio para evitar erro de UUID inválido
    if (!topicId || topicId.trim() === '') {
        console.warn('getFlashcards chamado com topicId vazio, retornando array vazio');
        return [];
    }
    const { data, error } = await supabase.from('flashcards').select('*').eq('topico_id', topicId);
    if (error) throw error;
    return (data as any[]).map(mapDbToFlashcard);
};

export const getFlashcardsMetadata = async (topicIds: string[]): Promise<Partial<Flashcard>[]> => {
    if (!topicIds || topicIds.length === 0) return [];

    // Filtrar IDs vazios
    const validIds = topicIds.filter(id => id && id.trim() !== '');
    if (validIds.length === 0) return [];

    // Supabase tem limite de URL length para .in() queries
    // Batching topic IDs em chunks de 100 para evitar Bad Request
    const BATCH_SIZE = 100;
    const PAGE_SIZE = 1000;
    let allData: any[] = [];

    // Dividir validIds em batches
    for (let batchStart = 0; batchStart < validIds.length; batchStart += BATCH_SIZE) {
        const batchIds = validIds.slice(batchStart, batchStart + BATCH_SIZE);

        let page = 0;
        let hasMore = true;

        while (hasMore) {
            const { data, error } = await supabase
                .from('flashcards')
                .select('id, topico_id, due_date, interval, ease_factor, tags, is_default')
                .in('topico_id', batchIds)
                .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

            if (error) {
                console.error(`[getFlashcardsMetadata] Erro no batch ${batchStart}-${batchStart + BATCH_SIZE}:`, error);
                throw error;
            }

            if (data && data.length > 0) {
                allData = [...allData, ...data];
                hasMore = data.length === PAGE_SIZE;
                page++;
            } else {
                hasMore = false;
            }
        }
    }

    console.log(`[getFlashcardsMetadata] Carregados ${allData.length} flashcards para ${validIds.length} tópicos (${Math.ceil(validIds.length / BATCH_SIZE)} batches)`);

    return allData.map(item => ({
        id: item.id,
        topico_id: item.topico_id,
        dueDate: item.due_date,
        interval: item.interval,
        easeFactor: item.ease_factor,
        tags: item.tags,
        is_default: item.is_default,
        // Campos obrigatórios que virão vazios inicialmente
        pergunta: '',
        resposta: '',
        _contentLoaded: false // Flag interna para indicar que precisa carregar conteúdo
    } as unknown as Partial<Flashcard>));
};

export const getFlashcardsContent = async (flashcardIds: string[]): Promise<Flashcard[]> => {
    if (!flashcardIds || flashcardIds.length === 0) return [];

    // Batching IDs em chunks de 100 para evitar Bad Request por URL muito longa
    const BATCH_SIZE = 100;
    let allData: any[] = [];

    for (let batchStart = 0; batchStart < flashcardIds.length; batchStart += BATCH_SIZE) {
        const batchIds = flashcardIds.slice(batchStart, batchStart + BATCH_SIZE);

        const { data, error } = await supabase
            .from('flashcards')
            .select('*')
            .in('id', batchIds);

        if (error) {
            console.error(`[getFlashcardsContent] Erro no batch ${batchStart}-${batchStart + BATCH_SIZE}:`, error);
            throw error;
        }

        if (data) {
            allData = [...allData, ...data];
        }
    }

    return allData.map(mapDbToFlashcard);
};
export const createFlashcards = async (topicId: string, { flashcards }: { flashcards: Omit<Flashcard, 'id' | 'topico_id' | 'interval' | 'easeFactor' | 'dueDate'>[] }): Promise<Flashcard[]> => {
    console.log('[createFlashcards] Iniciando criação de flashcards...');
    console.log('[createFlashcards] topicId:', topicId);
    console.log('[createFlashcards] quantidade:', flashcards.length);

    // Validar topicId para evitar erro de UUID inválido
    if (!topicId || topicId.trim() === '') {
        console.error('[createFlashcards] ERRO: topicId vazio!');
        throw new Error('Tópico não selecionado. Por favor, selecione um tópico antes de salvar os flashcards.');
    }

    const userId = await getUserId();
    console.log('[createFlashcards] userId:', userId);

    // Validar userId para evitar erro de UUID inválido
    if (!userId || userId.trim() === '') {
        console.error('[createFlashcards] ERRO: userId vazio!');
        throw new Error('Usuário não identificado. Por favor, faça login novamente.');
    }
    // Flashcards recém-criados devem ter interval = 0 (não estudados ainda)
    // e due_date para o futuro para não aparecerem na revisão diária imediatamente
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    // IMPORTANTE: Remover campo 'tags' pois não existe na tabela do banco de dados
    // O campo tags é usado apenas no frontend/aplicação, não no banco
    // NOTA: O campo is_default é preservado pois foi adicionado à tabela
    const flashcardsToInsert = flashcards.map(fc => {
        // Desestruturar para remover tags e outros campos que não existem no DB
        const { tags, _contentLoaded, is_default, ...dbFields } = fc as any;
        return {
            ...dbFields,
            topico_id: topicId,
            user_id: userId,
            interval: 0, // 0 indica que o flashcard nunca foi estudado
            ease_factor: 2.5,
            due_date: tomorrow.toISOString(), // Disponível para estudo a partir de amanhã
            is_default: is_default || false, // Preservar flag de flashcard padrão
        };
    });

    console.log('[createFlashcards] Inserindo no banco...', flashcardsToInsert.length, 'flashcards');

    // FIX: Cast data to any to bypass 'never' type issue.
    const { data, error } = await supabase.from('flashcards').insert(flashcardsToInsert as any).select();

    if (error) {
        console.error('[createFlashcards] [DIAGNOSTIC] ERRO do Supabase:', JSON.stringify(error, null, 2));
        const details = `Code: ${error.code}, Msg: ${error.message}, Details: ${error.details}, Hint: ${error.hint}`;
        throw new Error(`Erro ao salvar flashcards no banco: ${details}`);
    }

    console.log('[createFlashcards] ✅ Sucesso! Criados:', data?.length, 'flashcards');
    return (data as any[]).map(mapDbToFlashcard);
};
export const updateFlashcardApi = async (id: string, updates: Partial<Flashcard>): Promise<Flashcard> => {
    const dbPayload = mapFlashcardToDb(updates);
    const { data, error } = await supabase.from('flashcards').update(dbPayload).eq('id', id).select().single();
    if (error) throw error;
    return mapDbToFlashcard(data);
};
export const deleteFlashcard = async (id: string) => {
    const { error } = await supabase.from('flashcards').delete().eq('id', id);
    if (error) throw error;
};

/**
 * Deleta todos os flashcards de um tópico
 */
export const deleteFlashcardsByTopic = async (topicoId: string) => {
    const { error } = await supabase.from('flashcards').delete().eq('topico_id', topicoId);
    if (error) throw error;
};


// --- Study Session Management (Flashcard Sync) ---

/**
 * Busca uma sessão de estudo ativa para um deck específico
 */
export const getStudySession = async (userId: string, deckId: string) => {
    const { data, error } = await supabase
        .from('flashcard_study_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('deck_id', deckId)
        .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
    return data;
};

/**
 * Salva ou atualiza uma sessão de estudo (upsert)
 */
export const saveStudySession = async (session: {
    user_id: string;
    deck_id: string;
    current_index: number;
    deck_data: string[];
    answers: Record<string | number, 'errei' | 'dificil' | 'bom' | 'facil'>;
    session_start_time: string;
}) => {
    const { data, error } = await supabase
        .from('flashcard_study_sessions')
        .upsert({
            ...session,
            last_updated: new Date().toISOString()
        } as any, {
            onConflict: 'user_id,deck_id'
        })
        .select()
        .single();

    if (error) throw error;
    return data;
};

/**
 * Remove uma sessão de estudo
 */
export const deleteStudySession = async (userId: string, deckId: string) => {
    const { error } = await supabase
        .from('flashcard_study_sessions')
        .delete()
        .eq('user_id', userId)
        .eq('deck_id', deckId);

    if (error) throw error;
};



// --- FRIENDS SERVICES (Social) ---
export const getFriends = async (userId: string): Promise<User[]> => {
    const { data: friendshipsData, error: friendshipsError } = await supabase
        .from('friendships')
        .select('user_id_1, user_id_2')
        .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`)
        .eq('status', 'accepted');

    if (friendshipsError) throw friendshipsError;
    const friendships = (friendshipsData || []) as any[];

    if (friendships.length === 0) return [];
    const friendIds = friendships.map(f => f.user_id_1 === userId ? f.user_id_2 : f.user_id_1);

    const { data: friendsProfileData, error: friendsError } = await supabase
        .from('profiles')
        .select('user_id, name, email')
        .in('user_id', friendIds);

    if (friendsError) throw friendsError;
    const friendsData = (friendsProfileData || []) as any[];

    return friendsData.map(p => ({
        id: p.user_id,
        name: p.name,
        email: p.email,
    }));
};

export const getFriendRequests = async (userId: string): Promise<FriendRequest[]> => {
    const { data: requestsData, error: requestsError } = await supabase
        .from('friendships')
        .select('id, user_id_1')
        .eq('user_id_2', userId)
        .eq('status', 'pending');

    if (requestsError) throw requestsError;
    const requests = (requestsData || []) as any[];
    if (requests.length === 0) return [];

    const requesterIds = requests.map(r => r.user_id_1);

    const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', requesterIds);

    if (profilesError) throw profilesError;
    const profiles = (profilesData || []) as any[];

    const profilesMap = new Map(profiles.map(p => [p.user_id, p]));

    return requests.map(req => {
        const profile = profilesMap.get(req.user_id_1);
        return {
            friendship_id: req.id,
            requester_id: req.user_id_1,
            requester_name: profile?.name || 'Usuário desconhecido',
        };
    });
};

export const searchUsers = async (query: string, currentUserId: string): Promise<User[]> => {
    // Sanitizar e validar a query para evitar problemas com caracteres especiais
    const sanitizedQuery = query
        .trim()
        .slice(0, 100) // Limitar tamanho máximo para prevenir DoS
        .replace(/[%_\\]/g, '') // Remover caracteres especiais do SQL LIKE
        .replace(/[<>]/g, '') // Remover caracteres que podem causar problemas
        .trim();

    // Validação rigorosa
    if (!sanitizedQuery || sanitizedQuery.length < 2) {
        return [];
    }

    // Validar que não é apenas espaços ou caracteres especiais
    // Permitir letras, números, espaços, @, ponto e hífen (para emails e nomes)
    if (!/^[\w\s@.-]+$/.test(sanitizedQuery)) {
        console.warn('Query de busca contém caracteres inválidos, ignorando');
        return [];
    }

    try {
        const { data: relData, error: relError } = await supabase
            .from('friendships')
            .select('user_id_1, user_id_2')
            .or(`user_id_1.eq.${currentUserId},user_id_2.eq.${currentUserId}`);

        if (relError) {
            console.error('Error fetching friendships:', relError);
            throw relError;
        }

        const relationships = (relData || []) as any[];

        const existingRelationshipIds = new Set(
            relationships.flatMap(r => [r.user_id_1, r.user_id_2])
        );
        existingRelationshipIds.add(currentUserId);

        // Buscar usuários que correspondem à query
        // O Supabase trata automaticamente caracteres especiais na query
        const { data: usersData, error: usersError } = await supabase
            .from('profiles')
            .select('user_id, name, email')
            .or(`name.ilike.%${sanitizedQuery}%,email.ilike.%${sanitizedQuery}%`)
            .limit(50); // Buscar mais para depois filtrar

        if (usersError) {
            console.error('Error searching users:', usersError);
            throw usersError;
        }

        const users = (usersData || []) as any[];

        // Filtrar usuários que já são amigos ou o próprio usuário
        const filteredUsers = users
            .filter(p => !existingRelationshipIds.has(p.user_id))
            .slice(0, 10); // Limitar a 10 resultados

        return filteredUsers.map(p => ({
            id: p.user_id,
            name: p.name,
            email: p.email,
        }));
    } catch (error) {
        console.error('Failed to search users:', error);
        throw error;
    }
};

export const sendFriendRequest = async (requesterId: string, receiverId: string) => {
    // Verificar se já existe uma relação entre os dois usuários
    // Precisamos verificar ambas as direções: (A->B) e (B->A)
    // E também verificar todos os status (pending, accepted, declined, blocked)
    const { data: existingData1, error: checkError1 } = await supabase
        .from('friendships')
        .select('id, status')
        .eq('user_id_1', requesterId)
        .eq('user_id_2', receiverId)
        .limit(1);

    if (checkError1) {
        console.error('Error checking friendship (direction 1):', checkError1);
        throw checkError1;
    }

    const { data: existingData2, error: checkError2 } = await supabase
        .from('friendships')
        .select('id, status')
        .eq('user_id_1', receiverId)
        .eq('user_id_2', requesterId)
        .limit(1);

    if (checkError2) {
        console.error('Error checking friendship (direction 2):', checkError2);
        throw checkError2;
    }

    const existing = [...(existingData1 || []), ...(existingData2 || [])] as any[];

    if (existing && existing.length > 0) {
        const existingStatus = existing[0].status;
        if (existingStatus === 'accepted') {
            throw new Error("Vocês já são amigos.");
        } else if (existingStatus === 'pending') {
            throw new Error("Já existe um pedido de amizade pendente.");
        } else if (existingStatus === 'declined') {
            // Se foi recusado anteriormente, podemos permitir criar um novo pedido
            // Mas primeiro vamos deletar o registro antigo
            try {
                await supabase
                    .from('friendships')
                    .delete()
                    .eq('id', existing[0].id);
            } catch (deleteError) {
                console.error('Error deleting declined friendship:', deleteError);
                // Continua mesmo se não conseguir deletar
            }
        } else {
            throw new Error("Já existe uma relação entre vocês.");
        }
    }

    // Inserir novo pedido de amizade
    const { error: insertError } = await supabase
        .from('friendships')
        .insert({
            user_id_1: requesterId,
            user_id_2: receiverId,
            status: 'pending',
        } as any);

    if (insertError) {
        // Se o erro for 409 (Conflict), provavelmente houve uma race condition
        // ou existe uma constraint unique que não foi capturada na verificação
        if (insertError.code === '23505' || insertError.message?.includes('409') || insertError.message?.includes('duplicate')) {
            console.warn('Friendship already exists (race condition):', insertError);
            throw new Error("Já existe uma amizade ou um pedido pendente. Por favor, recarregue a página.");
        }
        console.error('Error inserting friendship:', insertError);
        throw insertError;
    }
};

export const acceptFriendRequest = async (friendshipId: string) => {
    const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', friendshipId);

    if (error) throw error;
};

export const declineFriendRequest = async (friendshipId: string) => {
    const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);

    if (error) throw error;
};
