CREATE TABLE IF NOT EXISTS meal_plans (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  plan_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meal_plan_members (
  plan_id TEXT NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (permission IN ('view', 'edit')),
  PRIMARY KEY (plan_id, account_id)
);
CREATE TABLE IF NOT EXISTS meal_plan_invites (
  token_hash TEXT PRIMARY KEY NOT NULL,
  plan_id TEXT NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (permission IN ('view', 'edit')),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS meal_plans_owner_idx ON meal_plans(owner_id);
CREATE INDEX IF NOT EXISTS meal_plan_members_account_idx ON meal_plan_members(account_id);
CREATE INDEX IF NOT EXISTS meal_plan_invites_plan_idx ON meal_plan_invites(plan_id);
