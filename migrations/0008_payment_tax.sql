-- Sales tax charged with a payment, by the buyer's state.
ALTER TABLE order_payments ADD COLUMN tax_minor INTEGER NOT NULL DEFAULT 0 CHECK (tax_minor >= 0);
