import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { handleAccountRequest } from '../../lib/account-api.mjs';
const require = createRequire(import.meta.url);
const { LocalAccountStore } = require('../../lib/local-account-store.js');

test('recipe visibility, ownership, validation and account deletion', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipes-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = (path, method = 'GET', body, cookie) => handleAccountRequest(new Request(`http://localhost${path}`, {
    method, headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  }), store);
  const signup = async username => {
    const res = await call('/api/auth/register', 'POST', { username, password: 'secure password 123' });
    assert.equal(res.status, 201);
    return res.headers.get('set-cookie').split(';')[0];
  };
  const alice = await signup('alice');
  const bob = await signup('bob');
  const recipe = { title: 'Pasta', category: 'Dinner', ingredients: 'Tomato\nPasta', instructions: 'Cook', notes: '', servings: '2', time: '20 min', sourceUrl: 'https://example.com/pasta', photo: '', public: false };
  assert.equal((await call('/api/recipes', 'POST', recipe)).status, 401);
  assert.equal((await call('/api/recipes', 'POST', { ...recipe, sourceUrl: 'javascript:alert(1)' }, alice)).status, 400);
  const created = await call('/api/recipes', 'POST', recipe, alice);
  assert.equal(created.status, 201);
  const { id } = (await created.json()).recipe;
  assert.equal((await (await call('/api/recipes')).json()).recipes.length, 0);
  assert.equal((await (await call('/api/recipes', 'GET', null, bob)).json()).recipes.length, 0);
  assert.equal((await (await call('/api/recipes', 'GET', null, alice)).json()).recipes[0].author, 'alice');
  assert.equal((await call(`/api/recipes/${id}`, 'PUT', { ...recipe, public: true }, bob)).status, 404);
  assert.equal((await call(`/api/recipes/${id}`, 'DELETE', null, bob)).status, 404);
  assert.equal((await call(`/api/recipes/${id}`, 'PUT', { ...recipe, public: true }, alice)).status, 200);
  const published = (await (await call('/api/recipes')).json()).recipes;
  assert.equal(published[0].sourceUrl, recipe.sourceUrl);
  assert.equal(published[0].mine, false);
  assert.equal((await call(`/api/recipes/${id}`, 'DELETE', null, alice)).status, 200);
  assert.equal((await (await call('/api/recipes')).json()).recipes.length, 0);
  assert.equal((await call('/api/recipes', 'POST', recipe, alice)).status, 201);
  assert.equal((await call('/api/auth/account', 'DELETE', { password: 'secure password 123' }, alice)).status, 200);
  assert.equal(store.listRecipes('').length, 0);
});
