-- Landing Page Feature Tables
-- Table for early access codes
CREATE TABLE access_codes (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT, -- Optional description for the code
  max_uses INTEGER DEFAULT 10, -- How many times this code can be used
  current_uses INTEGER DEFAULT 0, -- How many times it has been used
  is_active BOOLEAN DEFAULT TRUE, -- Whether the code is currently active
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP -- Optional expiration date
);

-- Table for tracking access code usage
CREATE TABLE access_code_usage (
  id SERIAL PRIMARY KEY,
  code_id INTEGER REFERENCES access_codes(id) ON DELETE CASCADE,
  ip_address VARCHAR(45) NOT NULL,
  country_code VARCHAR(2),
  region VARCHAR(100),
  city VARCHAR(100),
  user_agent TEXT,
  used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Email list (formerly the waitlist): landing-page signups, also a marketing audience source
CREATE TABLE email_list (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  ip_address VARCHAR(45),
  country_code VARCHAR(2),
  region VARCHAR(100),
  city VARCHAR(100),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  referral_code VARCHAR(10) UNIQUE,
  unsubscribed_at TIMESTAMP,
  bounce_status VARCHAR(20) CHECK (bounce_status IS NULL OR bounce_status IN ('bounced', 'complained')),
  complained_at TIMESTAMP,
  unsubscribe_token VARCHAR(64)
);

-- Create indexes for performance
CREATE INDEX idx_access_codes_code ON access_codes(code);
CREATE INDEX idx_access_codes_active ON access_codes(is_active);
CREATE INDEX idx_access_code_usage_code_id ON access_code_usage(code_id);
CREATE INDEX idx_access_code_usage_ip ON access_code_usage(ip_address);
CREATE INDEX idx_email_list_email ON email_list(email);
CREATE INDEX idx_email_list_referral_code ON email_list(referral_code);
CREATE UNIQUE INDEX idx_email_list_unsubscribe_token ON email_list(unsubscribe_token) WHERE unsubscribe_token IS NOT NULL;
CREATE INDEX idx_email_list_unsubscribed ON email_list(unsubscribed_at) WHERE unsubscribed_at IS NOT NULL;
CREATE INDEX idx_email_list_bounce_status ON email_list(bounce_status) WHERE bounce_status IS NOT NULL;

-- Create referrals table to track referral usage
CREATE TABLE IF NOT EXISTS referrals (
  id SERIAL PRIMARY KEY,
  referrer_email_list_id INT REFERENCES email_list(id) ON DELETE CASCADE NOT NULL,
  referred_email_list_id INT REFERENCES email_list(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (referred_email_list_id) -- Each email list entry can only be referred once
);

-- Create indexes for referrals table
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_email_list ON referrals(referrer_email_list_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON referrals(referred_email_list_id);
CREATE INDEX IF NOT EXISTS idx_referrals_created_at ON referrals(created_at);
