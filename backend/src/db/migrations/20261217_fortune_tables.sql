-- Migration: Fortune unlocks & records tables
-- Extracted from runtime DDL in backend/src/services/payments/routes.ts
-- Run once via DB migration pipeline (never on runtime request path).

CREATE TABLE IF NOT EXISTS fortune_unlocks (
  order_id TEXT PRIMARY KEY,
  member_id TEXT,
  product_code TEXT NOT NULL,
  amount INT NOT NULL,
  is_member_price BOOLEAN NOT NULL DEFAULT FALSE,
  unlock_token TEXT UNIQUE NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  pg_tx_id TEXT,
  pay_method TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fortune_unlocks_member
  ON fortune_unlocks (member_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS fortune_records (
  id BIGSERIAL PRIMARY KEY,
  member_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  yongsin TEXT NOT NULL DEFAULT '',
  weak_element TEXT NOT NULL DEFAULT '',
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fortune_records_member
  ON fortune_records (member_id, created_at DESC);
