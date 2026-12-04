CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipe_json TEXT NOT NULL,
  public INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS recipes_account_idx ON recipes(account_id);
CREATE INDEX IF NOT EXISTS recipes_public_idx ON recipes(public, updated_at);
