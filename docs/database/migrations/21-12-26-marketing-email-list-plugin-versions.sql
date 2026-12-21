-- Bring the schema files in line with the database: waitlist -> email_list (+ unsubscribe/bounce tracking),
-- marketing email tables, notification_preferences.marketing_email_enabled, plugin_versions,
-- competitions.creation_fee_paid and TIMESTAMPTZ competition dates.
-- Idempotent: these objects already exist in dev, so every step is guarded.

-- waitlist -> email_list
DO $$
BEGIN
  IF to_regclass('public.waitlist') IS NOT NULL AND to_regclass('public.email_list') IS NULL THEN
    ALTER TABLE waitlist RENAME TO email_list;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'referrals' AND column_name = 'referrer_waitlist_id') THEN
    ALTER TABLE referrals RENAME COLUMN referrer_waitlist_id TO referrer_email_list_id;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'referrals' AND column_name = 'referred_waitlist_id') THEN
    ALTER TABLE referrals RENAME COLUMN referred_waitlist_id TO referred_email_list_id;
  END IF;
END $$;

ALTER INDEX IF EXISTS idx_waitlist_email RENAME TO idx_email_list_email;
ALTER INDEX IF EXISTS idx_waitlist_referral_code RENAME TO idx_email_list_referral_code;
ALTER INDEX IF EXISTS idx_referrals_referrer RENAME TO idx_referrals_referrer_email_list;

ALTER TABLE email_list
  ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS bounce_status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS complained_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS unsubscribe_token VARCHAR(64);

ALTER TABLE email_list DROP CONSTRAINT IF EXISTS email_list_bounce_status_check;
ALTER TABLE email_list
  ADD CONSTRAINT email_list_bounce_status_check
  CHECK (bounce_status IS NULL OR bounce_status IN ('bounced', 'complained'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_list_unsubscribe_token ON email_list(unsubscribe_token) WHERE unsubscribe_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_list_unsubscribed ON email_list(unsubscribed_at) WHERE unsubscribed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_list_bounce_status ON email_list(bounce_status) WHERE bounce_status IS NOT NULL;

-- Marketing email
CREATE TABLE IF NOT EXISTS marketing_audiences (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  source VARCHAR(20) NOT NULL CHECK (source IN ('users', 'email_list')),
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_marketing_audiences_created_at ON marketing_audiences(created_at);
CREATE INDEX IF NOT EXISTS idx_marketing_audiences_source ON marketing_audiences(source);

CREATE OR REPLACE FUNCTION update_marketing_audience_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_marketing_audience_timestamp ON marketing_audiences;
CREATE TRIGGER update_marketing_audience_timestamp
BEFORE UPDATE ON marketing_audiences
FOR EACH ROW
EXECUTE FUNCTION update_marketing_audience_timestamp();

CREATE TABLE IF NOT EXISTS marketing_campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  body_html TEXT NOT NULL,
  audience_id INT REFERENCES marketing_audiences(id) ON DELETE SET NULL,
  audience_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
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

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_status ON marketing_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_created_at ON marketing_campaigns(created_at);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_created_by ON marketing_campaigns(created_by);

CREATE OR REPLACE FUNCTION update_marketing_campaign_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_marketing_campaign_timestamp ON marketing_campaigns;
CREATE TRIGGER update_marketing_campaign_timestamp
BEFORE UPDATE ON marketing_campaigns
FOR EACH ROW
EXECUTE FUNCTION update_marketing_campaign_timestamp();

CREATE TABLE IF NOT EXISTS marketing_campaign_recipients (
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

CREATE INDEX IF NOT EXISTS idx_marketing_recipients_campaign_status ON marketing_campaign_recipients(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_marketing_recipients_email ON marketing_campaign_recipients(email);

CREATE TABLE IF NOT EXISTS marketing_email_events (
  id SERIAL PRIMARY KEY,
  campaign_id INT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  recipient_id INT REFERENCES marketing_campaign_recipients(id) ON DELETE SET NULL,
  email VARCHAR(255),
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('delivered', 'open', 'click', 'bounce', 'complaint', 'unsubscribe')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_marketing_email_events_campaign_id ON marketing_email_events(campaign_id);
CREATE INDEX IF NOT EXISTS idx_marketing_email_events_recipient_id ON marketing_email_events(recipient_id);
CREATE INDEX IF NOT EXISTS idx_marketing_email_events_type ON marketing_email_events(event_type);
CREATE INDEX IF NOT EXISTS idx_marketing_email_events_created_at ON marketing_email_events(created_at);

ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS marketing_email_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Plugin versions
CREATE TABLE IF NOT EXISTS plugin_versions (
  id SERIAL PRIMARY KEY,
  latest_version VARCHAR(20) NOT NULL,
  min_supported_version VARCHAR(20) NOT NULL,
  release_notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Competitions
ALTER TABLE competitions
  ADD COLUMN IF NOT EXISTS creation_fee_paid BOOLEAN NOT NULL DEFAULT FALSE;

-- Existing naive timestamps are treated as UTC.
DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_name = 'competitions' AND column_name = 'startdate') = 'timestamp without time zone' THEN
    ALTER TABLE competitions
      ALTER COLUMN startdate TYPE TIMESTAMPTZ USING startdate AT TIME ZONE 'UTC',
      ALTER COLUMN enddate TYPE TIMESTAMPTZ USING enddate AT TIME ZONE 'UTC';
  END IF;
END $$;
