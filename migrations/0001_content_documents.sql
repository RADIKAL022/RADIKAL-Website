CREATE TABLE IF NOT EXISTS content_documents (
  path TEXT PRIMARY KEY NOT NULL,
  raw TEXT NOT NULL CHECK (json_valid(raw)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
