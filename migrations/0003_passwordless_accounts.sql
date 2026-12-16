-- Customers sign in with a code sent by email, so no password is stored.
ALTER TABLE customer_accounts DROP COLUMN password_hash;
