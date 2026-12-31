-- ============================================
-- MIGRATION: Cargos e plano geral da mentoria
-- Descrição: cada cargo guarda o plano geral montado pelo mentor. Só
--            administradores leem e escrevem. Não altera nenhuma tabela existente.
--            Aplicar depois de 20270101_protege_is_admin.sql.
-- ============================================

CREATE TABLE IF NOT EXISTS cargos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mentor_id UUID DEFAULT auth.uid() REFERENCES profiles(user_id) ON DELETE SET NULL,
    nome TEXT NOT NULL CHECK (length(btrim(nome)) > 0),
    orgao TEXT,
    banca TEXT,
    data_prova DATE,
    plano JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(plano) = 'object'),
    revisao INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE cargos IS 'Cargos da mentoria, com o plano geral montado pelo mentor';
COMMENT ON COLUMN cargos.mentor_id IS 'Quem criou o cargo';
COMMENT ON COLUMN cargos.plano IS 'Matérias, assuntos, semanas, ciclo e minutos por dia (utils/planoCargo.ts)';
COMMENT ON COLUMN cargos.revisao IS 'Sobe a cada gravação; evita que uma aba sobrescreva a outra';

CREATE INDEX IF NOT EXISTS idx_cargos_mentor_id ON cargos(mentor_id);

ALTER TABLE cargos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage cargos" ON cargos;
CREATE POLICY "Admins manage cargos" ON cargos
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.is_admin))
    WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.is_admin));
