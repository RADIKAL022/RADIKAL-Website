-- One payment record per order. An order with no row here has not been sent to PayPal.
CREATE TABLE IF NOT EXISTS order_payments (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES customer_orders(id) ON DELETE CASCADE,
  paypal_order_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'pending', 'paid', 'failed', 'refunded')),
  environment TEXT NOT NULL CHECK (environment IN ('sandbox', 'live')),
  shipping_minor INTEGER NOT NULL CHECK (shipping_minor >= 0),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  capture_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX IF NOT EXISTS order_payments_capture ON order_payments(capture_id);
