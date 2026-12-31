-- ============================================
-- MIGRATION: Contador diário de uso da IA
-- Descrição: a função "ia" conta as chamadas de cada pessoa por dia e para no
--            limite. Só o servidor (service_role) lê e escreve.
-- ============================================

CREATE TABLE IF NOT EXISTS uso_ia (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    dia DATE NOT NULL,
    chamadas INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, dia)
);

COMMENT ON TABLE uso_ia IS 'Chamadas à IA por pessoa e por dia (horário de Brasília)';

-- Sem policies de propósito: ninguém acessa pelo app.
ALTER TABLE uso_ia ENABLE ROW LEVEL SECURITY;

-- Soma uma chamada e diz se ela cabe no limite. Um único comando: pedidos simultâneos não furam o teto.
CREATE OR REPLACE FUNCTION public.registrar_uso_ia(p_user_id UUID, p_limite INTEGER)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    WITH soma AS (
        INSERT INTO public.uso_ia AS u (user_id, dia)
        SELECT p_user_id, (now() AT TIME ZONE 'America/Sao_Paulo')::date WHERE p_limite > 0
        ON CONFLICT (user_id, dia) DO UPDATE SET chamadas = u.chamadas + 1 WHERE u.chamadas < p_limite
        RETURNING 1
    )
    SELECT EXISTS (SELECT 1 FROM soma);
$$;

REVOKE ALL ON FUNCTION public.registrar_uso_ia(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_uso_ia(UUID, INTEGER) TO service_role;
