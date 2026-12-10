import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { LocalAccountStore } = require('../../lib/local-account-store.js');

test('photo quota allows five site-wide attempts per UTC day and resets on a new day', t => {
  const dir = mkdtempSync(join(tmpdir(), 'photo-quota-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 5; i++) assert.equal(store.consumeRecipePhotoQuota('2026-12-11'), true);
  assert.equal(store.consumeRecipePhotoQuota('2026-12-11'), false);
  assert.equal(store.consumeRecipePhotoQuota('2026-12-12'), true);
});

import { handleAccountRequest } from '../../lib/account-api.mjs';
test('cloud photo import requires a session, validates input and consumes a site-wide quota', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'photo-api-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  let calls = 0;
  const ai = { run: async (model, input) => { calls++; assert.equal(model, '@cf/meta/llama-4-scout-17b-16e-instruct'); assert.equal(input.max_tokens, 2048); return { response: JSON.stringify({ title: 'Cake', ingredients: ['Flour'], instructions: ['Bake'], servings: '', time: '', notes: '' }) }; } };
  const request = (path, body, cookie, options = {}) => handleAccountRequest(new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }), store, options);
  const signed = await request('/api/auth/register', { username: 'cook', password: 'secure password 123' });
  const cookie = signed.headers.get('set-cookie').split(';')[0];
  const payload = { image: 'data:image/jpeg;base64,/9j/AA==' };
  assert.equal((await request('/api/recipes/photo', payload, null, { ai })).status, 401);
  assert.equal((await request('/api/recipes/photo', { image: 'data:text/html;base64,AAAA' }, cookie, { ai })).status, 400);
  assert.equal((await request('/api/recipes/photo', payload, cookie)).status, 503);
  for (let i = 0; i < 5; i++) {
    const response = await request('/api/recipes/photo', payload, cookie, { ai });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).recipe.title, 'Cake');
  }
  assert.equal((await request('/api/recipes/photo', payload, cookie, { ai })).status, 429);
  const second = await request('/api/auth/register', { username: 'cooktwo', password: 'secure password 123' });
  const secondCookie = second.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/recipes/photo', payload, secondCookie, { ai })).status, 429);
  assert.equal(calls, 5);
});

test('D1 quota uses the same atomic five-per-day operation', async t => {
  const { D1AccountStore } = await import('../../lib/d1-account-store.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'photo-d1-'));
  const local = new LocalAccountStore(dir);
  t.after(() => { local.close(); rmSync(dir, { recursive: true, force: true }); });
  const adapter = { prepare: sql => ({ bind: (...values) => ({ first: async () => local.database.prepare(sql).get(...values) || null }) }) };
  const store = new D1AccountStore(adapter);
  const results = await Promise.all(Array.from({ length: 8 }, () => store.consumeRecipePhotoQuota('2026-12-11')));
  assert.equal(results.filter(Boolean).length, 5);
  assert.equal(await store.consumeRecipePhotoQuota('2026-12-12'), true);
});