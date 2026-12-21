-- Marketing email: saved audiences, campaigns, per-recipient sends and provider events

CREATE TABLE marketing_audiences (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  source VARCHAR(20) NOT NULL CHECK (source IN ('users', 'email_list')),
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_marketing_audiences_created_at ON marketing_audiences(created_at);
CREATE INDEX idx_marketing_audiences_source ON marketing_audiences(source);

CREATE OR REPLACE FUNCTION update_marketing_audience_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_marketing_audience_timestamp
BEFORE UPDATE ON marketing_audiences
FOR EACH ROW
EXECUTE FUNCTION update_marketing_audience_timestamp();

CREATE TABLE marketing_campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  body_html TEXT NOT NULL,
  audience_id INT REFERENCES marketing_audiences(id) ON DELETE SET NULL,
  audience_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb, -- audience definition frozen at send time
  variable_context JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'failed', 'cancelled')),
  recipient_count INT NOT NULL DEFAULT 0,
  test_sent_at TIMESTAMP,
  sent_at TIMESTAMP,
  results JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_marketing_campaigns_status ON marketing_campaigns(status);
CREATE INDEX idx_marketing_campaigns_created_at ON marketing_campaigns(created_at);
CREATE INDEX idx_marketing_campaigns_created_by ON marketing_campaigns(created_by);

CREATE OR REPLACE FUNCTION update_marketing_campaign_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_marketing_campaign_timestamp
BEFORE UPDATE ON marketing_campaigns
FOR EACH ROW
EXECUTE FUNCTION update_marketing_campaign_timestamp();

CREATE TABLE marketing_campaign_recipients (
  id SERIAL PRIMARY KEY,
  campaign_id INT NOT NULL REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email_list_id INT REFERENCES email_list(id) ON DELETE SET NULL,
  email VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  idempotency_key VARCHAR(64) NOT NULL UNIQUE,
  provider_message_id VARCHAR(255),
  error_message TEXT,
  variables JSONB NOT NULL DEFAULT '{}'::jsonb,
  sent_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT marketing_recipients_target_chk CHECK (user_id IS NOT NULL OR email_list_id IS NOT NULL)
);

CREATE INDEX idx_marketing_recipients_campaign_status ON marketing_campaign_recipients(campaign_id, status);
CREATE INDEX idx_marketing_recipients_email ON marketing_campaign_recipients(email);

CREATE TABLE marketing_email_events (
  id SERIAL PRIMARY KEY,
  campaign_id INT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  recipient_id INT REFERENCES marketing_campaign_recipients(id) ON DELETE SET NULL,
  email VARCHAR(255),
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('delivered', 'open', 'click', 'bounce', 'complaint', 'unsubscribe')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_marketing_email_events_campaign_id ON marketing_email_events(campaign_id);
CREATE INDEX idx_marketing_email_events_recipient_id ON marketing_email_events(recipient_id);
CREATE INDEX idx_marketing_email_events_type ON marketing_email_events(event_type);
CREATE INDEX idx_marketing_email_events_created_at ON marketing_email_events(created_at);
