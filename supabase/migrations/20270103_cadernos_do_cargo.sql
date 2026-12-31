-- ============================================
-- MIGRATION: Cadernos de exercícios do cargo
-- Descrição: o mentor guarda o link do caderno em cada matéria ou assunto do
--            plano geral (cargos.plano). O aluno lê sempre a versão atual, com
--            os ids da cópia dele; nada é gravado no plano do aluno.
--            Aplicar depois de 20270102_convite_cargo.sql.
-- ============================================

-- Devolve {"dica": texto, "links": {id da disciplina ou do tópico do aluno: link}}.
-- NULL se o plano não veio de um cargo ou não é de quem chamou.
CREATE OR REPLACE FUNCTION public.cadernos_do_plano(p_plano UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'dica', c.plano ->> 'dicaCaderno',
        'links', COALESCE((
            SELECT jsonb_object_agg(a.ids ->> i.id, i.caderno)
            FROM (
                SELECT m.value ->> 'id' AS id, m.value ->> 'caderno' AS caderno
                FROM jsonb_array_elements(COALESCE(c.plano -> 'materias', '[]')) m
                UNION ALL
                SELECT s.value ->> 'id', s.value ->> 'caderno'
                FROM jsonb_array_elements(COALESCE(c.plano -> 'materias', '[]')) m
                CROSS JOIN jsonb_array_elements(COALESCE(m.value -> 'assuntos', '[]')) s
            ) i
            WHERE i.caderno IS NOT NULL AND a.ids ? i.id
        ), '{}')
    )
    FROM public.cargo_alunos a
    JOIN public.cargos c ON c.id = a.cargo_id
    WHERE a.study_plan_id = p_plano AND a.user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.cadernos_do_plano(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cadernos_do_plano(UUID) TO authenticated;
