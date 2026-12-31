-- ============================================
-- MIGRATION: Metas diárias (fila do dia)
-- Descrição: cria a tabela metas_diarias, gerada a partir da trilha semanal.
--            Em tabela existente, só garante as colunas de questões de
--            sessoes_estudo, que o app já usa. Os minutos por dia da semana
--            ficam em study_plans.planning_config -> 'minutosPorDia', junto com
--            'limiteTeoria' (matérias de teoria por dia) e 'pausas'.
-- ============================================

-- O app já lê e grava estas colunas, mas nenhuma migração anterior as criava
ALTER TABLE sessoes_estudo
    ADD COLUMN IF NOT EXISTS questoes_certas INTEGER,
    ADD COLUMN IF NOT EXISTS questoes_erradas INTEGER,
    ADD COLUMN IF NOT EXISTS banca TEXT,
    ADD COLUMN IF NOT EXISTS is_cebraspe BOOLEAN;

CREATE TABLE IF NOT EXISTS metas_diarias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    study_plan_id UUID NOT NULL REFERENCES study_plans(id) ON DELETE CASCADE,
    disciplina_id UUID REFERENCES disciplinas(id) ON DELETE CASCADE,
    topico_id UUID REFERENCES topicos(id) ON DELETE CASCADE,
    disciplina_nome TEXT NOT NULL DEFAULT '',
    titulo TEXT NOT NULL,
    modalidade TEXT NOT NULL DEFAULT 'teoria'
        CHECK (modalidade IN ('teoria', 'lei_seca', 'questao', 'redacao', 'revisao')),
    minutos INTEGER NOT NULL CHECK (minutos BETWEEN 1 AND 1440),
    data_original DATE NOT NULL,
    data_planejada DATE NOT NULL,
    ordem INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pendente'
        CHECK (status IN ('pendente', 'concluida', 'cancelada')),
    origem TEXT NOT NULL DEFAULT 'trilha' CHECK (origem IN ('trilha', 'extra')),
    chave_origem TEXT,
    data_conclusao DATE,
    sessao_id UUID REFERENCES sessoes_estudo(id) ON DELETE SET NULL,
    efeitos JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Impede que o mesmo item da trilha gere duas metas (NULL nas metas extras)
    CONSTRAINT metas_diarias_chave_unica UNIQUE (study_plan_id, chave_origem)
);

COMMENT ON TABLE metas_diarias IS 'Fila de metas do dia, gerada a partir da trilha semanal';
COMMENT ON COLUMN metas_diarias.data_original IS 'Dia em que a meta foi planejada na trilha; não muda no replanejamento, só ao retomar um plano pausado';
COMMENT ON COLUMN metas_diarias.data_planejada IS 'Dia atual da meta, recalculado pelo replanejamento';
COMMENT ON COLUMN metas_diarias.chave_origem IS 'weekKey|dia|item|ocorrência na trilha';
COMMENT ON COLUMN metas_diarias.efeitos IS 'O que a conclusão alterou, para permitir desfazer';

CREATE INDEX IF NOT EXISTS idx_metas_diarias_plano_status_data
    ON metas_diarias(study_plan_id, status, data_planejada);
CREATE INDEX IF NOT EXISTS idx_metas_diarias_user_id ON metas_diarias(user_id);
CREATE INDEX IF NOT EXISTS idx_metas_diarias_topico_id ON metas_diarias(topico_id);
CREATE INDEX IF NOT EXISTS idx_metas_diarias_sessao_id ON metas_diarias(sessao_id);

ALTER TABLE metas_diarias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own metas_diarias" ON metas_diarias;
CREATE POLICY "Users can view their own metas_diarias" ON metas_diarias
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own metas_diarias" ON metas_diarias;
CREATE POLICY "Users can insert their own metas_diarias" ON metas_diarias
    FOR INSERT WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (SELECT 1 FROM study_plans p WHERE p.id = study_plan_id AND p.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Users can update their own metas_diarias" ON metas_diarias;
CREATE POLICY "Users can update their own metas_diarias" ON metas_diarias
    FOR UPDATE USING (auth.uid() = user_id)
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (SELECT 1 FROM study_plans p WHERE p.id = study_plan_id AND p.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Users can delete their own metas_diarias" ON metas_diarias;
CREATE POLICY "Users can delete their own metas_diarias" ON metas_diarias
    FOR DELETE USING (auth.uid() = user_id);
