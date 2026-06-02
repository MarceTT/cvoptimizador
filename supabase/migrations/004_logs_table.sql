-- Application logs table for admin dashboard
-- Stores structured logs from all services

CREATE TABLE IF NOT EXISTS app_logs (
  id BIGSERIAL PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  level TEXT NOT NULL, -- ERROR, WARN, INFO, DEBUG
  source TEXT NOT NULL, -- e.g. 'extractor.py', 'optimizador.py'
  message TEXT NOT NULL,
  user_id TEXT REFERENCES users(id),
  optimization_id TEXT REFERENCES optimizations(id),
  metadata JSONB, -- extra context
  request_path TEXT,
  request_method TEXT,
  response_status INT
);

-- Indexes for common query patterns
CREATE INDEX idx_logs_timestamp ON app_logs(timestamp DESC);
CREATE INDEX idx_logs_level ON app_logs(level);
CREATE INDEX idx_logs_source ON app_logs(source);
CREATE INDEX idx_logs_user_id ON app_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_logs_optimization_id ON app_logs(optimization_id) WHERE optimization_id IS NOT NULL;
