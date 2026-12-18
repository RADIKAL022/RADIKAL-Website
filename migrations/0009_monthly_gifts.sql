-- Monthly gifts are PayPal subscriptions; their id is kept in paypal_order_id.
ALTER TABLE donations ADD COLUMN monthly INTEGER NOT NULL DEFAULT 0 CHECK (monthly IN (0, 1));
ALTER TABLE donations ADD COLUMN cancelled_at TEXT;

-- PayPal product and plan ids, so each is created only once.
CREATE TABLE IF NOT EXISTS paypal_plans (
  key TEXT PRIMARY KEY NOT NULL,
  paypal_id TEXT NOT NULL
) STRICT;
