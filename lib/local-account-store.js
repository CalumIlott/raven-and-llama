const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

class LocalAccountStore {
  constructor(dataDirectory) {
    fs.mkdirSync(dataDirectory, { recursive: true });
    this.filePath = path.join(dataDirectory, 'accounts.sqlite');
    this.legacyFilePath = path.join(dataDirectory, 'accounts.json');
    this.ensureDatabaseFile();
    this.database = new DatabaseSync(this.filePath, { timeout: 5000 });
    this.database.exec('PRAGMA foreign_keys = ON;');
    const journalMode = this.database.prepare('PRAGMA journal_mode').get().journal_mode;
    if (journalMode !== 'wal') this.database.exec('PRAGMA journal_mode = WAL');
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY NOT NULL,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        parent_pin_hash TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS account_sessions (
        token_hash TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        parent_verified_until INTEGER
      );
      CREATE INDEX IF NOT EXISTS account_sessions_account_id_idx
        ON account_sessions(account_id);
      CREATE TABLE IF NOT EXISTS account_progress (
        account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        progress_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recipes (
        id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        recipe_json TEXT NOT NULL,
        public INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS recipes_account_idx ON recipes(account_id);
      CREATE INDEX IF NOT EXISTS recipes_public_idx ON recipes(public, updated_at);
      CREATE TABLE IF NOT EXISTS recipe_favourites (account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, PRIMARY KEY (account_id, recipe_id));
      CREATE INDEX IF NOT EXISTS recipe_favourites_recipe_idx ON recipe_favourites(recipe_id);
      CREATE TABLE IF NOT EXISTS recipe_photo_quota (id INTEGER PRIMARY KEY CHECK (id = 1), day TEXT NOT NULL, used INTEGER NOT NULL CHECK (used >= 0));
CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS family_members (
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
  PRIMARY KEY (family_id, account_id)
);
CREATE TABLE IF NOT EXISTS family_invites (
  token_hash TEXT PRIMARY KEY NOT NULL,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS family_invites_family_idx ON family_invites(family_id);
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
      CREATE TABLE IF NOT EXISTS local_store_migrations (
        name TEXT PRIMARY KEY NOT NULL,
        completed_at TEXT NOT NULL
      );
    `);
    const accountColumns = new Set(this.database.prepare('PRAGMA table_info(accounts)').all().map(column => column.name));
    if (!accountColumns.has('parent_pin_hash')) this.database.exec('ALTER TABLE accounts ADD COLUMN parent_pin_hash TEXT');
    const sessionColumns = new Set(this.database.prepare('PRAGMA table_info(account_sessions)').all().map(column => column.name));
    if (!sessionColumns.has('parent_verified_until')) this.database.exec('ALTER TABLE account_sessions ADD COLUMN parent_verified_until INTEGER');
    this.importLegacyJson();
  }

  ensureDatabaseFile() {
    try {
      const descriptor = fs.openSync(this.filePath, 'wx', 0o600);
      fs.closeSync(descriptor);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    if (process.platform !== 'win32') fs.chmodSync(this.filePath, 0o600);
  }

  importLegacyJson() {
    const migrationName = 'accounts-json-to-sqlite-v1';
    const isComplete = () => this.database.prepare(
      'SELECT 1 AS complete FROM local_store_migrations WHERE name = ?'
    ).get(migrationName);
    if (isComplete()) return;

    const legacy = { users: [], sessions: [], progress: {} };

    if (fs.existsSync(this.legacyFilePath)) {
      const stored = JSON.parse(fs.readFileSync(this.legacyFilePath, 'utf8'));
      legacy.users = Array.isArray(stored.users) ? stored.users : [];
      legacy.sessions = Array.isArray(stored.sessions) ? stored.sessions : [];
      legacy.progress = stored.progress && typeof stored.progress === 'object' ? stored.progress : {};
    }

    this.database.exec('BEGIN IMMEDIATE');
    try {
      if (!isComplete()) {
        const insertUser = this.database.prepare(
          'INSERT INTO accounts (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'
        );
        const knownUsers = new Set();
        for (const user of legacy.users) {
          if (!user?.id || !user.username || !user.passwordHash) {
            throw new Error('Legacy account data is invalid; the JSON file was left unchanged');
          }
          insertUser.run(user.id, user.username, user.passwordHash, user.createdAt || new Date().toISOString());
          knownUsers.add(user.id);
        }

        const insertSession = this.database.prepare(
          'INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)'
        );
        for (const session of legacy.sessions) {
          if (knownUsers.has(session?.userId) && session.tokenHash && Number.isFinite(session.expiresAt)) {
            insertSession.run(session.tokenHash, session.userId, session.expiresAt);
          }
        }

        const insertProgress = this.database.prepare(
          'INSERT INTO account_progress (account_id, progress_json, updated_at) VALUES (?, ?, ?)'
        );
        for (const [accountId, progress] of Object.entries(legacy.progress)) {
          if (!knownUsers.has(accountId)) continue;
          insertProgress.run(accountId, JSON.stringify(progress), progress?.updatedAt || new Date().toISOString());
        }

        this.database.prepare(
          'INSERT INTO local_store_migrations (name, completed_at) VALUES (?, ?)'
        ).run(migrationName, new Date().toISOString());
      }
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  findUserByUsername(username) {
    return this.database.prepare(
      'SELECT id, username, password_hash AS passwordHash, parent_pin_hash AS parentPinHash, created_at AS createdAt FROM accounts WHERE username = ?'
    ).get(username) || null;
  }

  findUserById(id) {
    return this.database.prepare(
      'SELECT id, username, password_hash AS passwordHash, parent_pin_hash AS parentPinHash, created_at AS createdAt FROM accounts WHERE id = ?'
    ).get(id) || null;
  }

  createUser(user) {
    try {
      this.database.prepare(
        'INSERT INTO accounts (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'
      ).run(user.id, user.username, user.passwordHash, user.createdAt);
    } catch (error) {
      if (/UNIQUE constraint failed: accounts\.username/i.test(error.message)) {
        const duplicate = new Error('Username is already taken');
        duplicate.code = 'USERNAME_TAKEN';
        throw duplicate;
      }
      throw error;
    }
  }

  createSession(session) {
    this.database.prepare(
      `INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(token_hash) DO UPDATE SET account_id = excluded.account_id, expires_at = excluded.expires_at`
    ).run(session.tokenHash, session.userId, session.expiresAt);
  }

  findSession(tokenHash, now) {
    const user = this.database.prepare(
      `SELECT accounts.id, accounts.username
       FROM account_sessions
       JOIN accounts ON accounts.id = account_sessions.account_id
       WHERE account_sessions.token_hash = ? AND account_sessions.expires_at > ?`
    ).get(tokenHash, now);
    return user ? { id: user.id, username: user.username } : null;
  }

  deleteSession(tokenHash) {
    this.database.prepare('DELETE FROM account_sessions WHERE token_hash = ?').run(tokenHash);
  }

  deleteSessionsForUser(userId) {
    this.database.prepare('DELETE FROM account_sessions WHERE account_id = ?').run(userId);
  }

  updatePassword(userId, passwordHash) {
    this.database.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').run(passwordHash, userId);
  }

  updateParentPin(userId, parentPinHash) {
    this.database.prepare('UPDATE accounts SET parent_pin_hash = ? WHERE id = ?').run(parentPinHash, userId);
  }

  markParentVerified(tokenHash, validUntil) {
    this.database.prepare('UPDATE account_sessions SET parent_verified_until = ? WHERE token_hash = ?').run(validUntil, tokenHash);
  }

  isParentVerified(tokenHash, now) {
    return Boolean(this.database.prepare('SELECT 1 FROM account_sessions WHERE token_hash = ? AND parent_verified_until > ?').get(tokenHash, now));
  }

  deleteAccount(userId) {
    this.database.prepare('DELETE FROM accounts WHERE id = ?').run(userId);
  }

  getProgress(userId) {
    const row = this.database.prepare(
      'SELECT progress_json AS progressJson FROM account_progress WHERE account_id = ?'
    ).get(userId);
    return row ? JSON.parse(row.progressJson) : null;
  }

  getLeaderboardProfiles() {
    return this.database.prepare(
      `SELECT accounts.username, account_progress.progress_json AS progressJson
       FROM accounts
       JOIN account_progress ON account_progress.account_id = accounts.id`
    ).all().map(row => ({ username: row.username, profile: JSON.parse(row.progressJson) }));
  }

  saveProgress(userId, profile) {
    this.database.prepare(
      `INSERT INTO account_progress (account_id, progress_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at`
    ).run(userId, JSON.stringify(profile), profile.updatedAt || new Date().toISOString());
  }

  consumeRecipePhotoQuota(day) {
    return Boolean(this.database.prepare(`INSERT INTO recipe_photo_quota (id, day, used) VALUES (1, ?, 1)
      ON CONFLICT(id) DO UPDATE SET day = excluded.day, used = CASE WHEN day = excluded.day THEN used + 1 ELSE 1 END
      WHERE day != excluded.day OR used < 5 RETURNING used`).get(day));
  }
  listRecipes(userId, offset = 0) {
    return this.database.prepare(`SELECT r.id, r.account_id AS accountId, r.recipe_json AS recipeJson, a.username,
      EXISTS (SELECT 1 FROM recipe_favourites f WHERE f.recipe_id = r.id AND f.account_id = ?1) AS favourite
      FROM recipes r JOIN accounts a ON a.id = r.account_id
      WHERE r.public = 1 OR r.account_id = ?2 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members fm JOIN family_members viewer ON viewer.family_id = fm.family_id WHERE fm.account_id = r.account_id AND viewer.account_id = ?2)) ORDER BY r.updated_at DESC, r.id DESC LIMIT 100 OFFSET ?3`).all(userId || '', userId || '', offset);
  }

  setRecipeFavourite(id, userId) {
    return Boolean(this.database.prepare(`INSERT INTO recipe_favourites (account_id, recipe_id) SELECT ?1, r.id FROM recipes r WHERE r.id = ?2 AND (r.public = 1 OR r.account_id = ?1 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members fm JOIN family_members viewer ON viewer.family_id = fm.family_id WHERE fm.account_id = r.account_id AND viewer.account_id = ?1))) ON CONFLICT(account_id, recipe_id) DO UPDATE SET recipe_id = excluded.recipe_id RETURNING recipe_id`).get(userId, id));
  }
  removeRecipeFavourite(id, userId) { this.database.prepare('DELETE FROM recipe_favourites WHERE account_id = ? AND recipe_id = ?').run(userId, id); }

  saveRecipe(id, userId, recipe) {
    this.database.prepare(`INSERT INTO recipes (id, account_id, recipe_json, public, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET recipe_json = excluded.recipe_json, public = excluded.public, updated_at = excluded.updated_at
      WHERE recipes.account_id = excluded.account_id`).run(id, userId, JSON.stringify(recipe), recipe.public ? 1 : 0, new Date().toISOString());
  }

  deleteRecipe(id, userId) {
    return this.database.prepare('DELETE FROM recipes WHERE id = ? AND account_id = ?').run(id, userId).changes > 0;
  }

  ownsRecipe(id, userId) {
    return Boolean(this.database.prepare('SELECT 1 FROM recipes WHERE id = ? AND account_id = ?').get(id, userId));
  }
  listMealPlans(userId) { return this.database.prepare("SELECT p.id, p.owner_id AS ownerId, p.plan_json AS planJson, p.version, p.updated_at AS updatedAt, a.username AS ownerName, CASE WHEN p.owner_id = ?1 THEN 'owner' ELSE m.permission END AS permission FROM meal_plans p JOIN accounts a ON a.id = p.owner_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = ?1 AND EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = m.family_id AND fm.account_id = p.owner_id) WHERE p.owner_id = ?1 OR m.account_id = ?1 ORDER BY p.updated_at DESC, p.id DESC LIMIT 200").all(userId); }
  getMealPlan(id,userId) { return this.database.prepare("SELECT p.id, p.owner_id AS ownerId, p.plan_json AS planJson, p.version, p.updated_at AS updatedAt, a.username AS ownerName, CASE WHEN p.owner_id = ?2 THEN 'owner' ELSE m.permission END AS permission FROM meal_plans p JOIN accounts a ON a.id = p.owner_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = ?2 AND EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = m.family_id AND fm.account_id = p.owner_id) WHERE p.id = ?1 AND (p.owner_id = ?2 OR m.account_id = ?2)").get(id,userId) || null; }
  createMealPlan(id, userId, data) { this.database.prepare("INSERT INTO meal_plans (id, owner_id, plan_json, updated_at) VALUES (?1, ?2, ?3, ?4)").run(id, userId, JSON.stringify(data), new Date().toISOString()); }
  updateMealPlan(id,userId,data,version) { return this.database.prepare("UPDATE meal_plans SET plan_json = ?3, version = version + 1, updated_at = ?4 WHERE id = ?1 AND version = ?5 AND (owner_id = ?2 OR EXISTS (SELECT 1 FROM meal_plan_members m JOIN family_members fm ON fm.family_id = m.family_id WHERE m.plan_id = ?1 AND m.account_id = ?2 AND m.permission = 'edit' AND fm.account_id = meal_plans.owner_id))").run(id,userId,JSON.stringify(data),new Date().toISOString(),version).changes > 0; }
  deleteMealPlan(id, userId) { return this.database.prepare("DELETE FROM meal_plans WHERE id = ?1 AND owner_id = ?2").run(id, userId).changes > 0; }
  listMealPlanMembers(id,userId) { return this.database.prepare("SELECT member.account_id AS accountId, a.username, COALESCE(m.permission, 'none') AS permission FROM meal_plans p JOIN family_members owner ON owner.account_id = p.owner_id JOIN family_members member ON member.family_id = owner.family_id AND member.account_id != p.owner_id JOIN accounts a ON a.id = member.account_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = member.account_id AND m.family_id = owner.family_id WHERE p.id = ?1 AND p.owner_id = ?2 ORDER BY a.username").all(id,userId); }
  updateMealPlanMember(id,userId,memberId,permission) { return this.database.prepare("INSERT INTO meal_plan_members (plan_id, family_id, account_id, permission) SELECT p.id, owner.family_id, target.account_id, ?4 FROM meal_plans p JOIN family_members owner ON owner.account_id = p.owner_id JOIN family_members target ON target.family_id = owner.family_id AND target.account_id = ?3 WHERE p.id = ?1 AND p.owner_id = ?2 AND target.account_id != p.owner_id ON CONFLICT(plan_id, account_id) DO UPDATE SET permission = excluded.permission, family_id = excluded.family_id").run(id,userId,memberId,permission).changes > 0; }
  removeMealPlanMember(id, userId, memberId) { return this.database.prepare("DELETE FROM meal_plan_members WHERE plan_id = ?1 AND account_id = ?3 AND EXISTS (SELECT 1 FROM meal_plans WHERE id = ?1 AND owner_id = ?2)").run(id, userId, memberId).changes > 0; }
  canViewRecipe(id,userId) { return Boolean(this.database.prepare("SELECT 1 FROM recipes r WHERE r.id = ?1 AND (r.public = 1 OR r.account_id = ?2 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members owner JOIN family_members viewer ON viewer.family_id = owner.family_id WHERE owner.account_id = r.account_id AND viewer.account_id = ?2)))").get(id,userId)); }
  getFamily(userId) { return this.database.prepare("SELECT f.id, f.name, f.owner_id AS ownerId, m.role FROM family_members m JOIN families f ON f.id = m.family_id WHERE m.account_id = ?1").get(userId) || null; }
  listFamilyMembers(id) { return this.database.prepare("SELECT m.account_id AS accountId, a.username, m.role FROM family_members m JOIN accounts a ON a.id = m.account_id WHERE m.family_id = ?1 ORDER BY m.role DESC, a.username").all(id); }
  createFamily(id, name, userId) { this.database.exec('BEGIN IMMEDIATE'); try { this.database.prepare("INSERT INTO families (id, name, owner_id) VALUES (?1, ?2, ?3)").run(id,name,userId); this.database.prepare("INSERT INTO family_members (family_id, account_id, role) VALUES (?1, ?2, 'owner')").run(id,userId); this.database.exec('COMMIT'); } catch (error) { this.database.exec('ROLLBACK'); throw error; } }
  createFamilyInvite(id,userId,hash,expires) { return this.database.prepare("INSERT INTO family_invites (token_hash, family_id, expires_at) SELECT ?3, id, ?4 FROM families WHERE id = ?1 AND owner_id = ?2").run(id,userId,hash,expires).changes > 0; }
  acceptFamilyInvite(hash,userId,now) { this.database.exec('BEGIN IMMEDIATE'); try { const result=this.database.prepare("INSERT INTO family_members (family_id, account_id, role) SELECT family_id, ?2, 'member' FROM family_invites WHERE token_hash = ?1 AND expires_at > ?3 AND NOT EXISTS (SELECT 1 FROM family_members WHERE account_id = ?2) ON CONFLICT(account_id) DO NOTHING").run(hash,userId,now); if(result.changes) this.database.prepare("DELETE FROM family_invites WHERE token_hash = ?1 AND EXISTS (SELECT 1 FROM family_members m WHERE m.family_id = family_invites.family_id AND m.account_id = ?2)").run(hash,userId); this.database.exec('COMMIT'); return result.changes > 0; } catch(error) { this.database.exec('ROLLBACK'); throw error; } }
  revokeFamilyInvites(id,userId) { this.database.prepare("DELETE FROM family_invites WHERE family_id = ?1 AND EXISTS (SELECT 1 FROM families WHERE id = ?1 AND owner_id = ?2)").run(id,userId); }
  removeFamilyMember(id,userId,memberId) { return this.database.prepare("DELETE FROM family_members WHERE family_id = ?1 AND account_id = ?3 AND role = 'member' AND EXISTS (SELECT 1 FROM families WHERE id = ?1 AND owner_id = ?2)").run(id,userId,memberId).changes > 0; }
  leaveFamily(id,userId) { return this.database.prepare("DELETE FROM family_members WHERE family_id = ?1 AND account_id = ?2 AND role = 'member'").run(id,userId).changes > 0; }
  deleteFamily(id,userId) { return this.database.prepare("DELETE FROM families WHERE id = ?1 AND owner_id = ?2").run(id,userId).changes > 0; }
  getOwnedRecipe(id, userId) { const row = this.database.prepare('SELECT recipe_json AS recipeJson FROM recipes WHERE id = ? AND account_id = ?').get(id, userId); return row ? JSON.parse(row.recipeJson) : null; }
  hasRecipeVariants(id, userId) { return Boolean(this.database.prepare("SELECT 1 FROM recipes WHERE account_id = ? AND json_extract(recipe_json, '$.primaryRecipeId') = ? LIMIT 1").get(userId, id)); }
  createRecipePrimary(id, rootId, userId, data) {
    this.database.exec('BEGIN IMMEDIATE'); try {
      this.database.prepare('INSERT INTO recipes (id, account_id, recipe_json, public, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, userId, JSON.stringify(data), data.public ? 1 : 0, new Date().toISOString());
      this.database.prepare("UPDATE recipes SET recipe_json = json_set(recipe_json, '$.primaryRecipeId', ?), updated_at = ? WHERE account_id = ? AND id != ? AND (id = ? OR json_extract(recipe_json, '$.primaryRecipeId') = ?)").run(id, new Date().toISOString(), userId, id, rootId, rootId);
      this.database.exec('COMMIT');
    } catch (error) { this.database.exec('ROLLBACK'); throw error; }
  }
  close() {
    this.database.close();
  }
}

module.exports = { LocalAccountStore };
