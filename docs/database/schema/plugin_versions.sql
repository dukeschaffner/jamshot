-- Sterio plugin release metadata (latest and minimum supported version)
CREATE TABLE plugin_versions (
  id SERIAL PRIMARY KEY,
  latest_version VARCHAR(20) NOT NULL,
  min_supported_version VARCHAR(20) NOT NULL,
  release_notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
