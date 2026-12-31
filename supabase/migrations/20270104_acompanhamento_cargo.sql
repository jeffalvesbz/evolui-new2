-- ============================================
-- MIGRATION: Atualização do plano, acompanhamento e recados da mentoria
-- Descrição: o aluno recebe a nova versão do plano sem perder o que mudou, o
--            mentor vê o andamento de cada aluno e manda recados.
--            A comparação das versões é feita no app (utils/atualizacaoPlano.ts);
--            aqui o resultado é gravado de uma vez, só no plano de quem chamou.
--            Aplicar depois de 20270103_cadernos_do_cargo.sql.
-- ============================================

CREATE TABLE IF NOT EXISTS recados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cargo_id UUID NOT NULL REFERENCES cargos(id) ON DELETE CASCADE,
    aluno_id UUID REFERENCES cargo_alunos(id) ON DELETE CASCADE,
    texto TEXT NOT NULL CHECK (length(btrim(texto)) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE recados IS 'Recados do mentor para os alunos de um cargo';
COMMENT ON COLUMN recados.aluno_id IS 'NULL = todos os alunos do cargo';

CREATE INDEX IF NOT EXISTS idx_recados_cargo_id ON recados(cargo_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recados_aluno_id ON recados(aluno_id);

ALTER TABLE recados ENABLE ROW LEVEL SECURITY;

-- O aluno lê os dele pela função mentoria_do_plano.
DROP POLICY IF EXISTS "Admins manage recados" ON recados;
CREATE POLICY "Admins manage recados" ON recados
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.is_admin))
    WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.is_admin));

-- Resumo para a tela inicial do aluno. NULL se o plano não veio de um cargo ou não é de quem chamou.
CREATE OR REPLACE FUNCTION public.mentoria_do_plano(p_plano UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'cargo', c.nome,
        'versao', c.versao,
        'versaoRecebida', a.versao_recebida,
        'recados', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', r.id, 'texto', r.texto, 'criadoEm', r.created_at, 'novo', r.created_at > a.recados_vistos_em
            ) ORDER BY r.created_at DESC)
            FROM (
                SELECT * FROM public.recados x
                WHERE x.cargo_id = a.cargo_id AND x.created_at >= a.created_at
                  AND (x.aluno_id IS NULL OR x.aluno_id = a.id)
                ORDER BY x.created_at DESC
                LIMIT 30
            ) r
        ), '[]')
    )
    FROM public.cargo_alunos a
    JOIN public.cargos c ON c.id = a.cargo_id
    WHERE a.study_plan_id = p_plano AND a.user_id = auth.uid();
$$;

-- O que o app precisa para comparar as versões.
CREATE OR REPLACE FUNCTION public.plano_do_mentor(p_plano UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'versao', c.versao,
        'recebido', a.plano_recebido,
        'atual', CASE WHEN c.versao > a.versao_recebida THEN c.plano_publicado ELSE a.plano_recebido END,
        'ids', a.ids,
        'inicio', a.inicio
    )
    FROM public.cargo_alunos a
    JOIN public.cargos c ON c.id = a.cargo_id
    WHERE a.study_plan_id = p_plano AND a.user_id = auth.uid();
$$;

-- Grava a atualização inteira ou nada. Só alcança linhas do próprio aluno, neste plano.
CREATE OR REPLACE FUNCTION public.aplicar_plano_do_mentor(p_plano UUID, p_versao INTEGER, p_mudancas JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user UUID := auth.uid();
    v_vinculo public.cargo_alunos;
    v_cargo public.cargos;
    v_ciclo UUID;
BEGIN
    SELECT * INTO v_vinculo FROM public.cargo_alunos
    WHERE study_plan_id = p_plano AND user_id = v_user FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Este plano não veio de um mentor' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_cargo FROM public.cargos WHERE id = v_vinculo.cargo_id FOR SHARE;
    IF v_cargo.versao <> p_versao THEN
        RAISE EXCEPTION 'O plano mudou enquanto era aplicado' USING ERRCODE = '40001';
    END IF;

    INSERT INTO public.disciplinas (id, user_id, study_plan_id, nome)
    SELECT d.id, v_user, p_plano, d.nome
    FROM jsonb_to_recordset(COALESCE(p_mudancas -> 'disciplinasNovas', '[]')) AS d(id UUID, nome TEXT);

    INSERT INTO public.topicos (id, user_id, disciplina_id, titulo)
    SELECT t.id, v_user, d.id, t.titulo
    FROM jsonb_to_recordset(COALESCE(p_mudancas -> 'topicosNovos', '[]')) AS t(id UUID, disciplina_id UUID, titulo TEXT)
    JOIN public.disciplinas d ON d.id = t.disciplina_id AND d.user_id = v_user AND d.study_plan_id = p_plano;

    UPDATE public.disciplinas d SET nome = n.nome
    FROM jsonb_to_recordset(COALESCE(p_mudancas -> 'disciplinasRenomeadas', '[]')) AS n(id UUID, nome TEXT)
    WHERE d.id = n.id AND d.user_id = v_user AND d.study_plan_id = p_plano;

    UPDATE public.topicos t SET titulo = n.nome
    FROM jsonb_to_recordset(COALESCE(p_mudancas -> 'topicosRenomeados', '[]')) AS n(id UUID, nome TEXT),
         public.disciplinas d
    WHERE t.id = n.id AND t.user_id = v_user AND d.id = t.disciplina_id AND d.study_plan_id = p_plano;

    UPDATE public.study_plans SET
        trilhas_por_semana = COALESCE(p_mudancas -> 'trilhas', trilhas_por_semana),
        planning_config = CASE WHEN p_mudancas ? 'minutosPorDia'
            THEN COALESCE(planning_config, '{}') || jsonb_build_object('minutosPorDia', p_mudancas -> 'minutosPorDia')
            ELSE planning_config END,
        data_alvo = CASE WHEN p_mudancas ? 'dataProva' THEN (p_mudancas ->> 'dataProva')::date ELSE data_alvo END
    WHERE id = p_plano AND user_id = v_user;

    -- Metas já geradas de atividades que continuam no mesmo dia
    UPDATE public.metas_diarias m SET
        modalidade = n.modalidade, minutos = n.minutos, titulo = n.titulo, disciplina_nome = n.disciplina_nome,
        disciplina_id = d.id, topico_id = t.id
    FROM jsonb_to_recordset(COALESCE(p_mudancas -> 'metas', '[]'))
             AS n(id UUID, modalidade TEXT, minutos INTEGER, titulo TEXT, disciplina_nome TEXT, disciplina_id UUID, topico_id UUID)
    LEFT JOIN public.disciplinas d ON d.id = n.disciplina_id AND d.user_id = v_user
    LEFT JOIN public.topicos t ON t.id = n.topico_id AND t.user_id = v_user
    WHERE m.id = n.id AND m.user_id = v_user AND m.study_plan_id = p_plano AND m.status = 'pendente';

    IF p_mudancas ? 'ciclo' THEN
        SELECT id INTO v_ciclo FROM public.ciclos
        WHERE id = (p_mudancas -> 'ciclo' ->> 'id')::uuid AND user_id = v_user AND study_plan_id = p_plano;
        IF v_ciclo IS NULL THEN
            INSERT INTO public.ciclos (user_id, study_plan_id, nome) VALUES (v_user, p_plano, v_cargo.nome) RETURNING id INTO v_ciclo;
        ELSE
            DELETE FROM public.sessoes_ciclo WHERE ciclo_id = v_ciclo;
        END IF;
        INSERT INTO public.sessoes_ciclo (user_id, ciclo_id, disciplina_id, ordem, tempo_previsto)
        SELECT v_user, v_ciclo, d.id, e.ordinality - 1, (e.value ->> 'minutos')::int * 60
        FROM jsonb_array_elements(p_mudancas -> 'ciclo' -> 'etapas') WITH ORDINALITY e
        JOIN public.disciplinas d ON d.id = (e.value ->> 'disciplina_id')::uuid AND d.user_id = v_user AND d.study_plan_id = p_plano;
    END IF;

    UPDATE public.cargo_alunos SET
        plano_recebido = CASE WHEN v_cargo.versao > versao_recebida THEN v_cargo.plano_publicado ELSE plano_recebido END,
        versao_recebida = v_cargo.versao,
        ids = COALESCE(p_mudancas -> 'ids', ids)
    WHERE id = v_vinculo.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.marcar_recados_vistos(p_plano UUID, p_ate TIMESTAMPTZ)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.cargo_alunos SET recados_vistos_em = GREATEST(recados_vistos_em, LEAST(p_ate, now()))
    WHERE study_plan_id = p_plano AND user_id = auth.uid();
$$;

-- Andamento de cada aluno do cargo, só em totais. Vazio para quem não é administrador.
CREATE OR REPLACE FUNCTION public.acompanhar_alunos(p_cargo UUID)
RETURNS TABLE (
    id UUID, nome TEXT, inicio DATE, entrou_em TIMESTAMPTZ, versao_recebida INTEGER, pausado_desde DATE,
    ultimo_estudo DATE, minutos_semana INTEGER, metas_concluidas INTEGER, metas_atrasadas INTEGER,
    questoes INTEGER, acertos INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT a.id, p.name, a.inicio, a.created_at, a.versao_recebida, z.inicio,
           s.ultimo, COALESCE(s.semana, 0)::int, m.concluidas::int, m.atrasadas::int,
           COALESCE(s.questoes, 0)::int, COALESCE(s.acertos, 0)::int
    FROM public.cargo_alunos a
    JOIN public.profiles p ON p.user_id = a.user_id
    JOIN public.study_plans sp ON sp.id = a.study_plan_id
    CROSS JOIN (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS dia) hoje
    LEFT JOIN LATERAL (
        SELECT (e.value ->> 'inicio')::date AS inicio
        FROM jsonb_array_elements(COALESCE(sp.planning_config -> 'pausas', '[]')) e
        WHERE e.value ->> 'fim' IS NULL
        LIMIT 1
    ) z ON TRUE
    CROSS JOIN LATERAL (
        SELECT max(x.data_estudo) AS ultimo,
               round(sum(x.tempo_estudado) FILTER (WHERE x.data_estudo >= date_trunc('week', hoje.dia)::date) / 60.0) AS semana,
               sum(COALESCE(x.questoes_certas, 0) + COALESCE(x.questoes_erradas, 0)) AS questoes,
               sum(COALESCE(x.questoes_certas, 0)) AS acertos
        FROM public.sessoes_estudo x WHERE x.study_plan_id = a.study_plan_id
    ) s
    CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE x.status = 'concluida') AS concluidas,
               count(*) FILTER (WHERE x.status = 'pendente' AND x.data_original < COALESCE(z.inicio, hoje.dia)) AS atrasadas
        FROM public.metas_diarias x WHERE x.study_plan_id = a.study_plan_id
    ) m
    WHERE a.cargo_id = p_cargo
      AND EXISTS (SELECT 1 FROM public.profiles eu WHERE eu.user_id = auth.uid() AND eu.is_admin)
    ORDER BY p.name;
$$;

REVOKE ALL ON FUNCTION public.mentoria_do_plano(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plano_do_mentor(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.aplicar_plano_do_mentor(UUID, INTEGER, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.marcar_recados_vistos(UUID, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.acompanhar_alunos(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mentoria_do_plano(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.plano_do_mentor(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_plano_do_mentor(UUID, INTEGER, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.marcar_recados_vistos(UUID, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.acompanhar_alunos(UUID) TO authenticated;
