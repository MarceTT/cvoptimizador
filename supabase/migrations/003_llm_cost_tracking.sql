-- CVOptimizador LLM Cost Tracking
-- Adds columns to track Claude API usage and costs for analytics

-- Add template column if not exists (was in Prisma but not in migration 001)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'optimizations' AND column_name = 'template'
  ) THEN
    ALTER TABLE optimizations ADD COLUMN template TEXT DEFAULT 'clasico';
  END IF;
END $$;

-- LLM usage tracking columns
ALTER TABLE optimizations
  ADD COLUMN IF NOT EXISTS tokens_input INTEGER,
  ADD COLUMN IF NOT EXISTS tokens_output INTEGER,
  ADD COLUMN IF NOT EXISTS llm_cost_usd DECIMAL(10,6),
  ADD COLUMN IF NOT EXISTS llm_duration_ms INTEGER,
  ADD COLUMN IF NOT EXISTS llm_model TEXT;

-- Comments for documentation
COMMENT ON COLUMN optimizations.tokens_input IS 'Input tokens sent to Claude API';
COMMENT ON COLUMN optimizations.tokens_output IS 'Output tokens received from Claude API';
COMMENT ON COLUMN optimizations.llm_cost_usd IS 'Cost in USD for this API call';
COMMENT ON COLUMN optimizations.llm_duration_ms IS 'API call duration in milliseconds';
COMMENT ON COLUMN optimizations.llm_model IS 'Model used (e.g. claude-3-5-sonnet-20241022)';

-- Indexes for admin analytics queries
CREATE INDEX IF NOT EXISTS idx_opt_created_at ON optimizations(created_at);
CREATE INDEX IF NOT EXISTS idx_opt_llm_model ON optimizations(llm_model) WHERE llm_model IS NOT NULL;
