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

test('recipe metadata preserves multiple sources and tags and rejects unsafe links', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-metadata-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = (path, method, body, cookie) => handleAccountRequest(new Request(`http://localhost${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }), store);
  const signup = await call('/api/auth/register', 'POST', { username: 'cook', password: 'secure password 123' });
  const cookie = signup.headers.get('set-cookie').split(';')[0];
  const recipe = { title: 'Cake', category: '', ingredients: 'Flour', instructions: 'Bake', notes: '', servings: '', time: '', sourceUrl: '', photo: '', public: false, tags: ['dessert', 'birthday'], sources: [{ label: 'Family cookbook, p. 8', url: '' }, { label: 'Cake inspiration', url: 'https://example.com/cake' }] };
  const saved = await call('/api/recipes', 'POST', recipe, cookie);
  assert.equal(saved.status, 201);
  const result = (await saved.json()).recipe;
  assert.deepEqual(result.sources, recipe.sources);
  assert.deepEqual(result.tags, recipe.tags);
  assert.equal((await call('/api/recipes', 'POST', { ...recipe, sources: [{ label: 'bad', url: 'javascript:alert(1)' }] }, cookie)).status, 400);
});

test('line notes must refer to one exact ingredient or method line', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-line-notes-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  const call = (path, method, body, cookie) => handleAccountRequest(new Request(`http://localhost${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }), store);
  const signup = await call('/api/auth/register', 'POST', { username: 'cook', password: 'secure password 123' });
  const cookie = signup.headers.get('set-cookie').split(';')[0];
  const recipe = { title: 'Cake', category: '', ingredients: 'Flour\nMilk', instructions: 'Mix\nBake', notes: '', servings: '', time: '', sourceUrl: '', photo: '', public: false, lineNotes: [{ section: 'ingredients', line: 'Milk', note: 'Use oat milk' }] };
  const saved = await call('/api/recipes', 'POST', recipe, cookie);
  assert.equal(saved.status, 201);
  assert.deepEqual((await saved.json()).recipe.lineNotes, recipe.lineNotes);
  assert.equal((await call('/api/recipes', 'POST', { ...recipe, ingredients: 'Flour' }, cookie)).status, 400);
  assert.equal((await call('/api/recipes', 'POST', { ...recipe, ingredients: 'Milk\nMilk' }, cookie)).status, 400);
  assert.equal((await call('/api/recipes/import', 'POST', { url: 'http://127.0.0.1/' }, cookie)).status, 400);
  assert.equal((await call('/api/recipes/import', 'POST', { url: 'https://www.recipetineats.com/' })).status, 401);
});


test('favourites are scoped to an account and cannot expose private recipes', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-favourites-'));
  const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive:true, force:true }); });
  const call = (path, method='GET', body, cookie) => handleAccountRequest(new Request(`http://localhost${path}`, { method, headers:{ ...(cookie ? { cookie } : {}), ...(body ? { 'content-type':'application/json' } : {}) }, ...(body ? { body:JSON.stringify(body) } : {}) }), store);
  const signup = async username => (await call('/api/auth/register','POST',{username,password:'secure password 123'})).headers.get('set-cookie').split(';')[0];
  const alice = await signup('alice'), bob = await signup('bob');
  const recipe = {title:'Soup',category:'Dinner',ingredients:'Tomato',instructions:'Cook',notes:'',servings:'',time:'',sourceUrl:'',photo:'',public:true};
  const id = (await (await call('/api/recipes','POST',recipe,alice)).json()).recipe.id;
  const endpoint = `/api/recipes/${id}/favourite`;
  assert.equal((await call(endpoint,'PUT')).status,401);
  assert.equal((await call(endpoint,'PUT',null,bob)).status,200);
  assert.equal((await call(endpoint,'PUT',null,bob)).status,200);
  assert.equal((await (await call('/api/recipes','GET',null,bob)).json()).recipes[0].favourite,true);
  assert.equal((await (await call('/api/recipes','GET',null,alice)).json()).recipes[0].favourite,false);
  assert.equal((await call(`/api/recipes/${id}`,'PUT',{...recipe,public:false},alice)).status,200);
  assert.equal((await call(endpoint,'PUT',null,bob)).status,404);
  assert.equal((await (await call('/api/recipes','GET',null,bob)).json()).recipes.length,0);
  assert.equal((await call(endpoint,'DELETE',null,bob)).status,200);
  assert.equal((await call(`/api/recipes/${id}`,'DELETE',null,alice)).status,200);
});


test('D1 favourites use account-scoped queries and respect visibility', async t => {
  const { D1AccountStore } = await import('../../lib/d1-account-store.mjs');
  const dir = mkdtempSync(join(tmpdir(),'recipe-favourites-d1-')); const local = new LocalAccountStore(dir);
  t.after(() => { local.close(); rmSync(dir, { recursive:true, force:true }); });
  for (const id of ['alice','bob']) local.database.prepare('INSERT INTO accounts (id,username,password_hash,created_at) VALUES (?,?,?,?)').run(id,id,'hash','today');
  local.database.prepare('INSERT INTO recipes (id,account_id,recipe_json,public,updated_at) VALUES (?,?,?,?,?)').run('recipe','alice','{}',1,'today');
  const adapter = { prepare: sql => ({ bind: (...values) => ({ first: async () => local.database.prepare(sql).get(...values) || null, all: async () => ({ results:local.database.prepare(sql).all(...values) }), run: async () => ({ meta:{ changes:Number(local.database.prepare(sql).run(...values).changes) } }) }) }) };
  const store = new D1AccountStore(adapter);
  assert.equal(await store.setRecipeFavourite('recipe','bob'),true);
  assert.equal((await store.listRecipes('bob'))[0].favourite,1);
  assert.equal((await store.listRecipes('alice'))[0].favourite,0);
  local.database.prepare('UPDATE recipes SET public = 0 WHERE id = ?').run('recipe');
  assert.equal(await store.setRecipeFavourite('recipe','bob'),false);
  assert.equal((await store.listRecipes('bob')).length,0);
  await store.removeRecipeFavourite('recipe','bob');
});

test('recipe times persist as bounded optional minutes with legacy compatibility', async t => {
  const dir=mkdtempSync(join(tmpdir(),'recipe-times-')); const store=new LocalAccountStore(dir);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const call=(path,method='GET',body,cookie)=>handleAccountRequest(new Request(`http://localhost${path}`,{method,headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),store);
  const auth=await call('/api/auth/register','POST',{username:'times',password:'secure password 123'}); const cookie=auth.headers.get('set-cookie').split(';')[0];
  const recipe={title:'Cake',category:'',ingredients:'Flour',instructions:'Bake',notes:'',servings:'',time:'50 min',sourceUrl:'',photo:'',public:true,prepMinutes:15,cookMinutes:35,totalMinutes:50};
  assert.equal((await call('/api/recipes','POST',recipe,cookie)).status,201);
  const saved=(await (await call('/api/recipes','GET',null,cookie)).json()).recipes[0];
  assert.equal(saved.prepMinutes,15); assert.equal(saved.cookMinutes,35); assert.equal(saved.totalMinutes,50);
  assert.equal((await call('/api/recipes','POST',{...recipe,cookMinutes:-1},cookie)).status,400);
  assert.equal((await call('/api/recipes','POST',{...recipe,cookMinutes:1.5},cookie)).status,400);
  const legacy={...recipe}; delete legacy.prepMinutes; delete legacy.cookMinutes; delete legacy.totalMinutes;
  assert.equal((await call('/api/recipes','POST',legacy,cookie)).status,201);
});

test('long recipe notes survive saving and are bounded', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-long-notes-')); const store = new LocalAccountStore(dir);
  t.after(() => { store.close(); rmSync(dir,{recursive:true,force:true}); });
  const call = (path, method='GET', body, cookie) => handleAccountRequest(new Request(`http://localhost${path}`, {method, headers:{ ...(cookie ? {cookie} : {}), ...(body ? {'content-type':'application/json'} : {}) }, ...(body ? {body:JSON.stringify(body)} : {})}), store);
  const auth = await call('/api/auth/register','POST',{username:'notes',password:'secure password 123'}); const cookie = auth.headers.get('set-cookie').split(';')[0];
  const recipe = {title:'Cake',category:'',ingredients:'Flour',instructions:'Bake',notes:'a'.repeat(15000),servings:'',time:'',sourceUrl:'',photo:'',public:true};
  assert.equal((await call('/api/recipes','POST',recipe,cookie)).status,201);
  assert.equal((await (await call('/api/recipes','GET',null,cookie)).json()).recipes[0].notes.length,15000);
  assert.equal((await call('/api/recipes','POST',{...recipe,notes:'a'.repeat(20001)},cookie)).status,400);
});
