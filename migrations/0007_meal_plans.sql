CREATE TABLE IF NOT EXISTS meal_plans (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  plan_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meal_plan_members (
  plan_id TEXT NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  permission TEXT NOT NULL CHECK (permission IN ('view', 'edit')),
  PRIMARY KEY (plan_id, account_id),
  FOREIGN KEY (family_id, account_id) REFERENCES family_members(family_id, account_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS meal_plans_owner_idx ON meal_plans(owner_id);
CREATE INDEX IF NOT EXISTS meal_plan_members_account_idx ON meal_plan_members(account_id);


CREATE TRIGGER IF NOT EXISTS meal_plan_family_owner_leave AFTER DELETE ON family_members BEGIN
  DELETE FROM meal_plan_members WHERE family_id = OLD.family_id AND plan_id IN (SELECT id FROM meal_plans WHERE owner_id = OLD.account_id);
END;
