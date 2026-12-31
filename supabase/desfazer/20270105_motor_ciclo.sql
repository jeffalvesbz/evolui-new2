-- Desfaz supabase/migrations/20270105_motor_ciclo.sql.
-- Perde só o que a migração criou: posição do ciclo, metas presas, ligação com revisões,
-- ordem, ativo e etapas. As metas do ciclo e as reposições continuam, como metas extras.

BEGIN;

DROP FUNCTION IF EXISTS public.gravar_planejamento(UUID, JSONB, JSONB, UUID, INTEGER, INTEGER);
DROP TRIGGER IF EXISTS trg_ordenar_topico_novo ON public.topicos;
DROP FUNCTION IF EXISTS public.ordenar_topico_novo();

DROP INDEX IF EXISTS public.metas_diarias_ciclo_unico;
UPDATE public.metas_diarias SET origem = 'extra' WHERE origem IN ('ciclo', 'reposicao');
ALTER TABLE public.metas_diarias DROP CONSTRAINT IF EXISTS metas_diarias_origem_check;
ALTER TABLE public.metas_diarias ADD CONSTRAINT metas_diarias_origem_check CHECK (origem IN ('trilha', 'extra'));
ALTER TABLE public.metas_diarias DROP COLUMN IF EXISTS presa, DROP COLUMN IF EXISTS revisao_id;

ALTER TABLE public.ciclos DROP COLUMN IF EXISTS posicao;
ALTER TABLE public.disciplinas DROP COLUMN IF EXISTS ordem, DROP COLUMN IF EXISTS ativo, DROP COLUMN IF EXISTS etapas;
ALTER TABLE public.topicos DROP COLUMN IF EXISTS ordem, DROP COLUMN IF EXISTS ativo, DROP COLUMN IF EXISTS etapas;

COMMIT;

NOTIFY pgrst, 'reload schema';
