-- ============================================
-- MIGRATION: Motor do ciclo
-- Descrição: guarda a posição do ciclo, as metas colocadas em um dia pela pessoa,
--            a ligação da meta com a revisão e a ordem dos assuntos.
--            Só acrescenta: nenhum dado existente muda. Pode rodar de novo.
-- Desfazer:  supabase/desfazer/20270105_motor_ciclo.sql
-- ============================================

BEGIN;

ALTER TABLE public.ciclos
    ADD COLUMN IF NOT EXISTS posicao INTEGER NOT NULL DEFAULT 0 CHECK (posicao >= 0);
COMMENT ON COLUMN public.ciclos.posicao IS 'Índice da próxima etapa do ciclo a entrar na fila';

ALTER TABLE public.metas_diarias
    ADD COLUMN IF NOT EXISTS presa BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS revisao_id UUID REFERENCES public.revisoes(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.metas_diarias.presa IS 'Colocada neste dia pela pessoa; o replanejamento não move enquanto o dia não passar';
COMMENT ON COLUMN public.metas_diarias.revisao_id IS 'Revisão agendada que esta meta cumpre';
CREATE INDEX IF NOT EXISTS idx_metas_diarias_revisao_id ON public.metas_diarias(revisao_id);

ALTER TABLE public.metas_diarias DROP CONSTRAINT IF EXISTS metas_diarias_origem_check;
ALTER TABLE public.metas_diarias ADD CONSTRAINT metas_diarias_origem_check
    CHECK (origem IN ('trilha', 'extra', 'ciclo', 'reposicao'));
-- O ciclo nunca põe o mesmo assunto duas vezes na fila, nem com duas abas abertas
CREATE UNIQUE INDEX IF NOT EXISTS metas_diarias_ciclo_unico ON public.metas_diarias(study_plan_id, topico_id)
    WHERE origem = 'ciclo' AND status = 'pendente' AND modalidade IN ('teoria', 'lei_seca');

-- etapas: modalidades ligadas; NULL = todas
ALTER TABLE public.disciplinas
    ADD COLUMN IF NOT EXISTS ordem INTEGER,
    ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS etapas TEXT[];
ALTER TABLE public.topicos
    ADD COLUMN IF NOT EXISTS ordem INTEGER,
    ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS etapas TEXT[];

-- Assunto novo entra depois dos que já existem. Matérias antigas, sem ordem, continuam sem:
-- nelas vale o número do título.
CREATE OR REPLACE FUNCTION public.ordenar_topico_novo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_ultima INTEGER;
    v_sem_ordem BOOLEAN;
BEGIN
    IF NEW.ordem IS NULL THEN
        SELECT COALESCE(MAX(t.ordem), 0), COALESCE(BOOL_OR(t.ordem IS NULL), FALSE)
        INTO v_ultima, v_sem_ordem
        FROM public.topicos t WHERE t.disciplina_id = NEW.disciplina_id;
        IF NOT v_sem_ordem THEN
            NEW.ordem := v_ultima + 1;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ordenar_topico_novo ON public.topicos;
CREATE TRIGGER trg_ordenar_topico_novo BEFORE INSERT ON public.topicos
    FOR EACH ROW EXECUTE FUNCTION public.ordenar_topico_novo();

-- Grava o replanejamento de uma vez: ou muda tudo, ou nada. Roda com as permissões de quem chama.
-- p_datas: [{id, data_planejada, presa}]   p_novas: metas novas, com id
-- p_ciclo, p_de, p_para: anda a posição do ciclo só se ela ainda for p_de (outra aba pode ter andado)
CREATE OR REPLACE FUNCTION public.gravar_planejamento(
    p_plano UUID, p_datas JSONB, p_novas JSONB, p_ciclo UUID, p_de INTEGER, p_para INTEGER
)
RETURNS SETOF public.metas_diarias
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF p_ciclo IS NOT NULL THEN
        UPDATE public.ciclos SET posicao = p_para
        WHERE id = p_ciclo AND study_plan_id = p_plano AND user_id = auth.uid() AND posicao = p_de;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'O planejamento mudou em outro lugar' USING ERRCODE = 'P0001', HINT = 'recarregar';
        END IF;
    END IF;

    UPDATE public.metas_diarias m SET data_planejada = d.data_planejada, presa = d.presa
    FROM jsonb_to_recordset(p_datas) AS d(id UUID, data_planejada DATE, presa BOOLEAN)
    WHERE m.id = d.id AND m.study_plan_id = p_plano AND m.user_id = auth.uid() AND m.status = 'pendente';

    RETURN QUERY
    INSERT INTO public.metas_diarias (
        id, user_id, study_plan_id, disciplina_id, topico_id, disciplina_nome, titulo, modalidade, minutos,
        data_original, data_planejada, ordem, origem, presa
    )
    SELECT n.id, auth.uid(), p_plano, n.disciplina_id, n.topico_id, n.disciplina_nome, n.titulo, n.modalidade, n.minutos,
        n.data_original, n.data_planejada, n.ordem, n.origem, n.presa
    FROM jsonb_to_recordset(p_novas) AS n(
        id UUID, disciplina_id UUID, topico_id UUID, disciplina_nome TEXT, titulo TEXT, modalidade TEXT, minutos INTEGER,
        data_original DATE, data_planejada DATE, ordem INTEGER, origem TEXT, presa BOOLEAN
    )
    RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.gravar_planejamento(UUID, JSONB, JSONB, UUID, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gravar_planejamento(UUID, JSONB, JSONB, UUID, INTEGER, INTEGER) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
