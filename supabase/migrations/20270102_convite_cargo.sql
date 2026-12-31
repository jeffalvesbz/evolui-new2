-- ============================================
-- MIGRATION: Convite para o cargo e cópia do plano geral
-- Descrição: o mentor gera um código; o aluno entra com ele e recebe uma cópia
--            própria do plano (study_plans, disciplinas, tópicos, trilha e ciclo).
--            O aluno edita a cópia à vontade: ela não aponta para o plano geral.
--            Aplicar depois de 20270101_create_cargos.sql.
-- ============================================

ALTER TABLE cargos ADD COLUMN IF NOT EXISTS codigo_convite TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_cargos_codigo_convite ON cargos(codigo_convite);
COMMENT ON COLUMN cargos.codigo_convite IS 'Código que o aluno digita para entrar; NULL = convite desligado';

-- O mentor mexe em "plano" à vontade; os alunos só recebem o que ele envia
ALTER TABLE cargos ADD COLUMN IF NOT EXISTS plano_publicado JSONB;
ALTER TABLE cargos ADD COLUMN IF NOT EXISTS versao INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cargos ADD COLUMN IF NOT EXISTS publicado_em TIMESTAMPTZ;
COMMENT ON COLUMN cargos.plano_publicado IS 'Plano como foi enviado aos alunos pela última vez, com dataProva; NULL = nunca enviado';
COMMENT ON COLUMN cargos.versao IS 'Sobe a cada envio aos alunos';

CREATE TABLE IF NOT EXISTS cargo_alunos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cargo_id UUID NOT NULL REFERENCES cargos(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    -- Se o aluno apagar a cópia, o vínculo some e ele pode entrar de novo
    study_plan_id UUID REFERENCES study_plans(id) ON DELETE CASCADE,
    inicio DATE NOT NULL,
    plano_recebido JSONB NOT NULL,
    ids JSONB NOT NULL DEFAULT '{}'::jsonb,
    versao_recebida INTEGER NOT NULL DEFAULT 0,
    recados_vistos_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT cargo_alunos_unico UNIQUE (cargo_id, user_id)
);

ALTER TABLE cargo_alunos ADD COLUMN IF NOT EXISTS versao_recebida INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cargo_alunos ADD COLUMN IF NOT EXISTS recados_vistos_em TIMESTAMPTZ NOT NULL DEFAULT NOW();

COMMENT ON TABLE cargo_alunos IS 'Alunos ligados a um cargo e a cópia do plano de cada um';
COMMENT ON COLUMN cargo_alunos.inicio IS 'Segunda-feira da semana 1 do aluno';
COMMENT ON COLUMN cargo_alunos.plano_recebido IS 'Plano geral como estava ao entrar; base para comparar atualizações';
COMMENT ON COLUMN cargo_alunos.ids IS 'Id da matéria ou do assunto no plano geral -> id na cópia do aluno';

CREATE INDEX IF NOT EXISTS idx_cargo_alunos_user_id ON cargo_alunos(user_id);
CREATE INDEX IF NOT EXISTS idx_cargo_alunos_study_plan_id ON cargo_alunos(study_plan_id);

ALTER TABLE cargo_alunos ENABLE ROW LEVEL SECURITY;

-- Ninguém insere nem altera direto: só a função entrar_no_cargo.
DROP POLICY IF EXISTS "Students view own cargo_alunos" ON cargo_alunos;
CREATE POLICY "Students view own cargo_alunos" ON cargo_alunos
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins view cargo_alunos" ON cargo_alunos;
CREATE POLICY "Admins view cargo_alunos" ON cargo_alunos
    FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.is_admin));

-- Mostra o cargo antes de o aluno aceitar. Não expõe o plano.
CREATE OR REPLACE FUNCTION public.ver_convite(p_codigo TEXT)
RETURNS TABLE (nome TEXT, orgao TEXT, data_prova DATE, materias INTEGER, semanas INTEGER, ja_entrou BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT c.nome, c.orgao,
           CASE WHEN c.plano_publicado IS NULL THEN c.data_prova ELSE (c.plano_publicado ->> 'dataProva')::date END,
           jsonb_array_length(COALESCE(COALESCE(c.plano_publicado, c.plano) -> 'materias', '[]')),
           jsonb_array_length(COALESCE(COALESCE(c.plano_publicado, c.plano) -> 'semanas', '[]')),
           EXISTS (SELECT 1 FROM public.cargo_alunos a WHERE a.cargo_id = c.id AND a.user_id = auth.uid())
    FROM public.cargos c
    WHERE auth.uid() IS NOT NULL AND c.codigo_convite = p_codigo;
$$;

-- Liga quem chamou ao cargo e copia o plano geral, tudo ou nada.
-- Devolve o study_plan criado, ou o que já existia se a pessoa entrou antes.
CREATE OR REPLACE FUNCTION public.entrar_no_cargo(p_codigo TEXT, p_esta_semana BOOLEAN)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user UUID := auth.uid();
    v_cargo public.cargos;
    v_inicio DATE := date_trunc('week', now() AT TIME ZONE 'America/Sao_Paulo')::date;
    v_vinculo UUID;
    v_plano UUID;
    v_id UUID;
    v_ciclo UUID;
    v_ids JSONB := '{}';
    v_trilhas JSONB := '{}';
    v_trilha JSONB;
    v_config JSONB := '{}';
    v_dia TEXT;
    v_materia JSONB;
    v_assunto JSONB;
    v_semana RECORD;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Entre na sua conta para usar o convite' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_cargo FROM public.cargos WHERE codigo_convite = p_codigo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Convite inválido' USING ERRCODE = 'P0002';
    END IF;

    -- Depois do primeiro envio, quem entra recebe a última versão enviada
    v_cargo.plano := COALESCE(v_cargo.plano_publicado, v_cargo.plano || jsonb_build_object('dataProva', v_cargo.data_prova));
    v_cargo.data_prova := (v_cargo.plano ->> 'dataProva')::date;

    IF NOT p_esta_semana THEN
        v_inicio := v_inicio + 7;
    END IF;

    -- A chave única segura dois cliques ao mesmo tempo
    INSERT INTO public.cargo_alunos (cargo_id, user_id, inicio, plano_recebido, versao_recebida)
    VALUES (v_cargo.id, v_user, v_inicio, v_cargo.plano, v_cargo.versao)
    ON CONFLICT (cargo_id, user_id) DO NOTHING
    RETURNING id INTO v_vinculo;
    IF v_vinculo IS NULL THEN
        RETURN (SELECT study_plan_id FROM public.cargo_alunos WHERE cargo_id = v_cargo.id AND user_id = v_user);
    END IF;

    INSERT INTO public.study_plans (user_id, nome, descricao, data_alvo, banca, orgao)
    VALUES (v_user, v_cargo.nome, '', v_cargo.data_prova, v_cargo.banca, v_cargo.orgao)
    RETURNING id INTO v_plano;

    FOR v_materia IN SELECT value FROM jsonb_array_elements(COALESCE(v_cargo.plano -> 'materias', '[]')) LOOP
        INSERT INTO public.disciplinas (user_id, study_plan_id, nome)
        VALUES (v_user, v_plano, v_materia ->> 'nome')
        RETURNING id INTO v_id;
        v_ids := v_ids || jsonb_build_object(v_materia ->> 'id', v_id);

        FOR v_assunto IN SELECT value FROM jsonb_array_elements(COALESCE(v_materia -> 'assuntos', '[]')) LOOP
            INSERT INTO public.topicos (user_id, disciplina_id, titulo)
            VALUES (v_user, (v_ids ->> (v_materia ->> 'id'))::uuid, v_assunto ->> 'nome')
            RETURNING id INTO v_id;
            v_ids := v_ids || jsonb_build_object(v_assunto ->> 'id', v_id);
        END LOOP;
    END LOOP;

    -- Cada atividade vira um item da trilha, no mesmo formato que o app já lê (texto JSON)
    FOR v_semana IN
        SELECT value, ordinality FROM jsonb_array_elements(COALESCE(v_cargo.plano -> 'semanas', '[]')) WITH ORDINALITY
    LOOP
        v_trilha := '{}';
        FOREACH v_dia IN ARRAY ARRAY['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'] LOOP
            v_trilha := v_trilha || jsonb_build_object(v_dia, COALESCE((
                SELECT jsonb_agg(to_jsonb(jsonb_strip_nulls(jsonb_build_object(
                    'id', a.value ->> 'id',
                    'titulo', COALESCE(t.titulo, d.nome),
                    'disciplinaId', d.id,
                    'topicoId', t.id,
                    'type', a.value ->> 'modalidade',
                    'duracaoEstimada', a.value -> 'minutos',
                    'dica', a.value ->> 'dica',
                    'link', a.value ->> 'link'
                ))::text) ORDER BY a.ordinality)
                FROM jsonb_array_elements(COALESCE(v_semana.value -> v_dia, '[]')) WITH ORDINALITY a
                JOIN public.disciplinas d ON d.id = (v_ids ->> (a.value ->> 'materiaId'))::uuid
                LEFT JOIN public.topicos t ON t.id = (v_ids ->> (a.value ->> 'assuntoId'))::uuid
            ), '[]'));
        END LOOP;
        v_trilhas := v_trilhas || jsonb_build_object(
            to_char(v_inicio + 7 * (v_semana.ordinality::int - 1), 'YYYY-MM-DD'), v_trilha);
    END LOOP;

    -- Sem horas definidas pelo mentor, o app pergunta ao aluno
    IF EXISTS (
        SELECT 1 FROM jsonb_each_text(COALESCE(v_cargo.plano -> 'minutosPorDia', '{}')) m WHERE m.value::numeric > 0
    ) THEN
        v_config := jsonb_build_object('minutosPorDia', v_cargo.plano -> 'minutosPorDia');
    END IF;

    UPDATE public.study_plans SET trilhas_por_semana = v_trilhas, planning_config = v_config WHERE id = v_plano;

    IF jsonb_array_length(COALESCE(v_cargo.plano -> 'ciclo', '[]')) > 0 THEN
        INSERT INTO public.ciclos (user_id, study_plan_id, nome)
        VALUES (v_user, v_plano, v_cargo.nome)
        RETURNING id INTO v_ciclo;
        INSERT INTO public.sessoes_ciclo (user_id, ciclo_id, disciplina_id, ordem, tempo_previsto)
        SELECT v_user, v_ciclo, (v_ids ->> (e.value ->> 'materiaId'))::uuid, e.ordinality - 1, (e.value ->> 'minutos')::int * 60
        FROM jsonb_array_elements(v_cargo.plano -> 'ciclo') WITH ORDINALITY e
        WHERE v_ids ? (e.value ->> 'materiaId');
    END IF;

    UPDATE public.cargo_alunos SET study_plan_id = v_plano, ids = v_ids WHERE id = v_vinculo;
    RETURN v_plano;
END;
$$;

REVOKE ALL ON FUNCTION public.ver_convite(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.entrar_no_cargo(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ver_convite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.entrar_no_cargo(TEXT, BOOLEAN) TO authenticated;
