-- One-time gifts paid through PayPal. No donor details are stored; PayPal holds those.
CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY NOT NULL,
  paypal_order_id TEXT NOT NULL UNIQUE,
  program TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  status TEXT NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'pending', 'paid', 'failed', 'refunded')),
  environment TEXT NOT NULL CHECK (environment IN ('sandbox', 'live')),
  capture_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX IF NOT EXISTS donations_capture ON donations(capture_id);
