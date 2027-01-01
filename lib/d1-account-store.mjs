export class D1AccountStore {
  constructor(database) {
    if (!database) throw new Error('Cloudflare D1 binding DB is not configured');
    this.database = database;
  }

  async findUserByUsername(username) {
    const row = await this.database.prepare(
      'SELECT id, username, password_hash AS passwordHash, parent_pin_hash AS parentPinHash, created_at AS createdAt FROM accounts WHERE username = ?'
    ).bind(username).first();
    return row || null;
  }

  async findUserById(id) {
    const row = await this.database.prepare(
      'SELECT id, username, password_hash AS passwordHash, parent_pin_hash AS parentPinHash, created_at AS createdAt FROM accounts WHERE id = ?'
    ).bind(id).first();
    return row || null;
  }

  async createUser(user) {
    try {
      await this.database.prepare(
        'INSERT INTO accounts (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'
      ).bind(user.id, user.username, user.passwordHash, user.createdAt).run();
    } catch (error) {
      if (/unique|constraint/i.test(error.message)) {
        const duplicate = new Error('Username is already taken');
        duplicate.code = 'USERNAME_TAKEN';
        throw duplicate;
      }
      throw error;
    }
  }

  async createSession(session) {
    await this.database.prepare(
      'INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)'
    ).bind(session.tokenHash, session.userId, session.expiresAt).run();
  }

  async findSession(tokenHash, now) {
    const row = await this.database.prepare(
      `SELECT a.id, a.username
       FROM account_sessions s
       JOIN accounts a ON a.id = s.account_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    ).bind(tokenHash, now).first();
    return row || null;
  }

  async deleteSession(tokenHash) {
    await this.database.prepare('DELETE FROM account_sessions WHERE token_hash = ?').bind(tokenHash).run();
  }

  async deleteSessionsForUser(userId) {
    await this.database.prepare('DELETE FROM account_sessions WHERE account_id = ?').bind(userId).run();
  }

  async updatePassword(userId, passwordHash) {
    await this.database.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').bind(passwordHash, userId).run();
  }

  async updateParentPin(userId, parentPinHash) {
    await this.database.prepare('UPDATE accounts SET parent_pin_hash = ? WHERE id = ?').bind(parentPinHash, userId).run();
  }

  async markParentVerified(tokenHash, validUntil) {
    await this.database.prepare('UPDATE account_sessions SET parent_verified_until = ? WHERE token_hash = ?').bind(validUntil, tokenHash).run();
  }

  async isParentVerified(tokenHash, now) {
    const row = await this.database.prepare('SELECT 1 AS verified FROM account_sessions WHERE token_hash = ? AND parent_verified_until > ?').bind(tokenHash, now).first();
    return Boolean(row);
  }

  async deleteAccount(userId) {
    await this.database.batch([
      this.database.prepare('DELETE FROM recipes WHERE account_id = ?').bind(userId),
      this.database.prepare('DELETE FROM account_sessions WHERE account_id = ?').bind(userId),
      this.database.prepare('DELETE FROM account_progress WHERE account_id = ?').bind(userId),
      this.database.prepare('DELETE FROM accounts WHERE id = ?').bind(userId)
    ]);
  }

  async consumeRecipePhotoQuota(day) {
    return Boolean(await this.database.prepare(`INSERT INTO recipe_photo_quota (id, day, used) VALUES (1, ?, 1)
      ON CONFLICT(id) DO UPDATE SET day = excluded.day, used = CASE WHEN day = excluded.day THEN used + 1 ELSE 1 END
      WHERE day != excluded.day OR used < 5 RETURNING used`).bind(day).first());
  }
  async listRecipes(userId, offset = 0) {
    const { results } = await this.database.prepare(`SELECT r.id, r.account_id AS accountId, r.recipe_json AS recipeJson, a.username,
      EXISTS (SELECT 1 FROM recipe_favourites f WHERE f.recipe_id = r.id AND f.account_id = ?1) AS favourite
      FROM recipes r JOIN accounts a ON a.id = r.account_id
      WHERE r.public = 1 OR r.account_id = ?2 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members fm JOIN family_members viewer ON viewer.family_id = fm.family_id WHERE fm.account_id = r.account_id AND viewer.account_id = ?2)) ORDER BY r.updated_at DESC, r.id DESC LIMIT 100 OFFSET ?3`).bind(userId || '', userId || '', offset).all();
    return results;
  }

  async setRecipeFavourite(id, userId) {
    return Boolean(await this.database.prepare(`INSERT INTO recipe_favourites (account_id, recipe_id) SELECT ?1, r.id FROM recipes r WHERE r.id = ?2 AND (r.public = 1 OR r.account_id = ?1 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members fm JOIN family_members viewer ON viewer.family_id = fm.family_id WHERE fm.account_id = r.account_id AND viewer.account_id = ?1))) ON CONFLICT(account_id, recipe_id) DO UPDATE SET recipe_id = excluded.recipe_id RETURNING recipe_id`).bind(userId, id).first());
  }
  async removeRecipeFavourite(id, userId) { await this.database.prepare('DELETE FROM recipe_favourites WHERE account_id = ? AND recipe_id = ?').bind(userId, id).run(); }

  async saveRecipe(id, userId, recipe) {
    await this.database.prepare(`INSERT INTO recipes (id, account_id, recipe_json, public, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET recipe_json = excluded.recipe_json, public = excluded.public, updated_at = excluded.updated_at
      WHERE recipes.account_id = excluded.account_id`).bind(id, userId, JSON.stringify(recipe), recipe.public ? 1 : 0, new Date().toISOString()).run();
  }

  async deleteRecipe(id, userId) {
    const result = await this.database.prepare('DELETE FROM recipes WHERE id = ? AND account_id = ?').bind(id, userId).run();
    return result.meta.changes > 0;
  }

  async ownsRecipe(id, userId) {
    return Boolean(await this.database.prepare('SELECT 1 FROM recipes WHERE id = ? AND account_id = ?').bind(id, userId).first());
  }
  async listMealPlans(userId) { const {results}=await this.database.prepare("SELECT p.id, p.owner_id AS ownerId, p.plan_json AS planJson, p.version, p.updated_at AS updatedAt, a.username AS ownerName, CASE WHEN p.owner_id = ?1 THEN 'owner' ELSE m.permission END AS permission FROM meal_plans p JOIN accounts a ON a.id = p.owner_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = ?1 AND EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = m.family_id AND fm.account_id = p.owner_id) WHERE p.owner_id = ?1 OR m.account_id = ?1 ORDER BY p.updated_at DESC, p.id DESC LIMIT 200").bind(userId).all(); return results; }
  async getMealPlan(id,userId) { return await this.database.prepare("SELECT p.id, p.owner_id AS ownerId, p.plan_json AS planJson, p.version, p.updated_at AS updatedAt, a.username AS ownerName, CASE WHEN p.owner_id = ?2 THEN 'owner' ELSE m.permission END AS permission FROM meal_plans p JOIN accounts a ON a.id = p.owner_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = ?2 AND EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = m.family_id AND fm.account_id = p.owner_id) WHERE p.id = ?1 AND (p.owner_id = ?2 OR m.account_id = ?2)").bind(id,userId).first() || null; }
  async createMealPlan(id, userId, data) { await this.database.prepare("INSERT INTO meal_plans (id, owner_id, plan_json, updated_at) VALUES (?1, ?2, ?3, ?4)").bind(id, userId, JSON.stringify(data), new Date().toISOString()).run(); }
  async updateMealPlan(id,userId,data,version) { return (await this.database.prepare("UPDATE meal_plans SET plan_json = ?3, version = version + 1, updated_at = ?4 WHERE id = ?1 AND version = ?5 AND (owner_id = ?2 OR EXISTS (SELECT 1 FROM meal_plan_members m JOIN family_members fm ON fm.family_id = m.family_id WHERE m.plan_id = ?1 AND m.account_id = ?2 AND m.permission = 'edit' AND fm.account_id = meal_plans.owner_id))").bind(id,userId,JSON.stringify(data),new Date().toISOString(),version).run()).meta.changes > 0; }
  async deleteMealPlan(id, userId) { return (await this.database.prepare("DELETE FROM meal_plans WHERE id = ?1 AND owner_id = ?2").bind(id, userId).run()).meta.changes > 0; }
  async listMealPlanMembers(id,userId) { const {results}=await this.database.prepare("SELECT member.account_id AS accountId, a.username, COALESCE(m.permission, 'none') AS permission FROM meal_plans p JOIN family_members owner ON owner.account_id = p.owner_id JOIN family_members member ON member.family_id = owner.family_id AND member.account_id != p.owner_id JOIN accounts a ON a.id = member.account_id LEFT JOIN meal_plan_members m ON m.plan_id = p.id AND m.account_id = member.account_id AND m.family_id = owner.family_id WHERE p.id = ?1 AND p.owner_id = ?2 ORDER BY a.username").bind(id,userId).all(); return results; }
  async updateMealPlanMember(id,userId,memberId,permission) { return (await this.database.prepare("INSERT INTO meal_plan_members (plan_id, family_id, account_id, permission) SELECT p.id, owner.family_id, target.account_id, ?4 FROM meal_plans p JOIN family_members owner ON owner.account_id = p.owner_id JOIN family_members target ON target.family_id = owner.family_id AND target.account_id = ?3 WHERE p.id = ?1 AND p.owner_id = ?2 AND target.account_id != p.owner_id ON CONFLICT(plan_id, account_id) DO UPDATE SET permission = excluded.permission, family_id = excluded.family_id").bind(id,userId,memberId,permission).run()).meta.changes > 0; }
  async removeMealPlanMember(id, userId, memberId) { return (await this.database.prepare("DELETE FROM meal_plan_members WHERE plan_id = ?1 AND account_id = ?3 AND EXISTS (SELECT 1 FROM meal_plans WHERE id = ?1 AND owner_id = ?2)").bind(id, userId, memberId).run()).meta.changes > 0; }
  async canViewRecipe(id,userId) { return Boolean(await this.database.prepare("SELECT 1 FROM recipes r WHERE r.id = ?1 AND (r.public = 1 OR r.account_id = ?2 OR (json_extract(r.recipe_json, '$.visibility') = 'family' AND EXISTS (SELECT 1 FROM family_members owner JOIN family_members viewer ON viewer.family_id = owner.family_id WHERE owner.account_id = r.account_id AND viewer.account_id = ?2)))").bind(id,userId).first()); }
  async getFamily(userId) { return await this.database.prepare("SELECT f.id, f.name, f.owner_id AS ownerId, m.role FROM family_members m JOIN families f ON f.id = m.family_id WHERE m.account_id = ?1").bind(userId).first() || null; }
  async listFamilyMembers(id) { const { results } = await this.database.prepare("SELECT m.account_id AS accountId, a.username, m.role FROM family_members m JOIN accounts a ON a.id = m.account_id WHERE m.family_id = ?1 ORDER BY m.role DESC, a.username").bind(id).all(); return results; }
  async createFamily(id,name,userId) { await this.database.batch([this.database.prepare("INSERT INTO families (id, name, owner_id) VALUES (?1, ?2, ?3)").bind(id,name,userId), this.database.prepare("INSERT INTO family_members (family_id, account_id, role) VALUES (?1, ?2, 'owner')").bind(id,userId)]); }
  async createFamilyInvite(id,userId,hash,expires) { return (await this.database.prepare("INSERT INTO family_invites (token_hash, family_id, expires_at) SELECT ?3, id, ?4 FROM families WHERE id = ?1 AND owner_id = ?2").bind(id,userId,hash,expires).run()).meta.changes > 0; }
  async acceptFamilyInvite(hash,userId,now) { const [result] = await this.database.batch([this.database.prepare("INSERT INTO family_members (family_id, account_id, role) SELECT family_id, ?2, 'member' FROM family_invites WHERE token_hash = ?1 AND expires_at > ?3 AND NOT EXISTS (SELECT 1 FROM family_members WHERE account_id = ?2) ON CONFLICT(account_id) DO NOTHING").bind(hash,userId,now),this.database.prepare("DELETE FROM family_invites WHERE token_hash = ?1 AND EXISTS (SELECT 1 FROM family_members m WHERE m.family_id = family_invites.family_id AND m.account_id = ?2)").bind(hash,userId)]); return result.meta.changes > 0; }
  async revokeFamilyInvites(id,userId) { await this.database.prepare("DELETE FROM family_invites WHERE family_id = ?1 AND EXISTS (SELECT 1 FROM families WHERE id = ?1 AND owner_id = ?2)").bind(id,userId).run(); }
  async removeFamilyMember(id,userId,memberId) { return (await this.database.prepare("DELETE FROM family_members WHERE family_id = ?1 AND account_id = ?3 AND role = 'member' AND EXISTS (SELECT 1 FROM families WHERE id = ?1 AND owner_id = ?2)").bind(id,userId,memberId).run()).meta.changes > 0; }
  async leaveFamily(id,userId) { return (await this.database.prepare("DELETE FROM family_members WHERE family_id = ?1 AND account_id = ?2 AND role = 'member'").bind(id,userId).run()).meta.changes > 0; }
  async deleteFamily(id,userId) { return (await this.database.prepare("DELETE FROM families WHERE id = ?1 AND owner_id = ?2").bind(id,userId).run()).meta.changes > 0; }
  async getOwnedRecipe(id, userId) { const row = await this.database.prepare('SELECT recipe_json AS recipeJson FROM recipes WHERE id = ? AND account_id = ?').bind(id, userId).first(); return row ? JSON.parse(row.recipeJson) : null; }
  async hasRecipeVariants(id, userId) { return Boolean(await this.database.prepare("SELECT 1 FROM recipes WHERE account_id = ? AND json_extract(recipe_json, '$.primaryRecipeId') = ? LIMIT 1").bind(userId, id).first()); }
  async createRecipePrimary(id, rootId, userId, data) {
    const now = new Date().toISOString();
    await this.database.batch([
      this.database.prepare('INSERT INTO recipes (id, account_id, recipe_json, public, updated_at) VALUES (?, ?, ?, ?, ?)').bind(id, userId, JSON.stringify(data), data.public ? 1 : 0, now),
      this.database.prepare("UPDATE recipes SET recipe_json = json_set(recipe_json, '$.primaryRecipeId', ?), updated_at = ? WHERE account_id = ? AND id != ? AND (id = ? OR json_extract(recipe_json, '$.primaryRecipeId') = ?)").bind(id, now, userId, id, rootId, rootId)
    ]);
  }
  async getProgress(userId) {
    const row = await this.database.prepare(
      'SELECT progress_json AS progressJson FROM account_progress WHERE account_id = ?'
    ).bind(userId).first();
    return row ? JSON.parse(row.progressJson) : null;
  }

  async getLeaderboardProfiles() {
    const { results } = await this.database.prepare(
      `SELECT a.username, p.progress_json AS progressJson
       FROM accounts a
       JOIN account_progress p ON p.account_id = a.id`
    ).all();
    return results.map(row => ({ username: row.username, profile: JSON.parse(row.progressJson) }));
  }

  async saveProgress(userId, profile) {
    await this.database.prepare(
      `INSERT INTO account_progress (account_id, progress_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at`
    ).bind(userId, JSON.stringify(profile), profile.updatedAt).run();
  }
}
