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

test('recipe collection is paginated without exposing private recipes', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipes-pages-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  const response = await handleAccountRequest(new Request('http://localhost/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'cook', password: 'secure password 123' }) }), store);
  const { user } = await response.json();
  const recipe = { title: 'Soup', category: '', ingredients: 'water', instructions: 'boil', notes: '', servings: '', time: '', sourceUrl: '', photo: '', public: true };
  for (let i = 0; i < 101; i++) store.saveRecipe(crypto.randomUUID(), user.id, recipe);
  store.saveRecipe(crypto.randomUUID(), user.id, { ...recipe, public: false });
  const get = path => handleAccountRequest(new Request(`http://localhost${path}`), store);
  const first = await (await get('/api/recipes')).json();
  assert.equal(first.recipes.length, 100);
  assert.equal(first.nextOffset, 100);
  const second = await (await get('/api/recipes?offset=100')).json();
  assert.equal(second.recipes.length, 1);
  assert.equal(second.nextOffset, null);
  assert.equal((await get('/api/recipes?offset=-1')).status, 400);
});
