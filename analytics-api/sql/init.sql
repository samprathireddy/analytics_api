CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID,
  name TEXT NOT NULL,
  domain TEXT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NULL,
  revoked BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  url TEXT,
  referrer TEXT,
  device TEXT,
  ip_address INET,
  user_id TEXT,
  timestamp timestamptz NOT NULL,
  metadata JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_events_app_time ON events(app_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_events_event_time ON events(event_name, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_events_user_time ON events(user_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS short_urls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID REFERENCES apps(id),
  slug TEXT UNIQUE NOT NULL,
  target_url TEXT NOT NULL,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NULL,
  metadata JSONB DEFAULT '{}'
);
