import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { handleAccountRequest } from '../../lib/account-api.mjs';
const require = createRequire(import.meta.url);
const { LocalAccountStore } = require('../../lib/local-account-store.js');

test('recipe families keep source variants and allow a separate custom primary', async t => {
  const dir=mkdtempSync(join(tmpdir(),'recipe-family-')); const store=new LocalAccountStore(dir); t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const call=(path,method='GET',body,cookie)=>handleAccountRequest(new Request('http://localhost'+path,{method,headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),store);
  const signup=async username=>{const r=await call('/api/auth/register','POST',{username,password:'secure password 123'}); return r.headers.get('set-cookie').split(';')[0];};
  const alice=await signup('variantsalice'), bob=await signup('variantsbob');
  const base={title:'Chocolate cake',category:'Dessert',ingredients:'Flour',instructions:'Bake',notes:'Original note',servings:'',time:'',sourceUrl:'https://example.com/one',photo:'',public:false};
  const first=(await (await call('/api/recipes','POST',base,alice)).json()).recipe;
  let r=await call('/api/recipes','POST',{...base,sourceUrl:'https://example.com/two',notes:'Second note',primaryRecipeId:first.id},alice); assert.equal(r.status,201); const second=(await r.json()).recipe;
  assert.equal((await call('/api/recipes','POST',{...base,primaryRecipeId:first.id},bob)).status,400);
  assert.equal((await call('/api/recipes','DELETE',null,alice)).status,404);
  assert.equal((await call('/api/recipes/'+first.id,'DELETE',null,alice)).status,409);
  assert.equal((await call('/api/recipes/'+second.id+'/create-primary','POST',{},bob)).status,404);
  r=await call('/api/recipes/'+first.id+'/create-primary','POST',{},alice); assert.equal(r.status,201); const primary=(await r.json()).recipe;
  let all=(await (await call('/api/recipes','GET',null,alice)).json()).recipes;
  assert.equal(all.find(item=>item.id===first.id).primaryRecipeId,primary.id); assert.equal(all.find(item=>item.id===second.id).primaryRecipeId,primary.id);
  assert.equal(all.find(item=>item.id===first.id).sourceUrl,'https://example.com/one'); assert.equal(all.find(item=>item.id===second.id).notes,'Second note');
  r=await call('/api/recipes/'+primary.id,'PUT',{...primary,ingredients:'Flour\nChocolate',notes:'Our preferred version'},alice); assert.equal(r.status,200);
  all=(await (await call('/api/recipes','GET',null,alice)).json()).recipes; assert.equal(all.find(item=>item.id===first.id).ingredients,'Flour'); assert.equal(all.find(item=>item.id===second.id).notes,'Second note');
});

test('D1 recipe family operations preserve and regroup source recipes', async t => {
  const { D1AccountStore } = await import('../../lib/d1-account-store.mjs');
  const dir=mkdtempSync(join(tmpdir(),'variants-d1-')); const local=new LocalAccountStore(dir); t.after(()=>{local.close();rmSync(dir,{recursive:true,force:true});});
  for(const id of ['alice','bob']) local.database.prepare('INSERT INTO accounts (id,username,password_hash,created_at) VALUES (?,?,?,?)').run(id,id,'hash','today');
  const adapter={prepare:sql=>({bind:(...values)=>({first:async()=>local.database.prepare(sql).get(...values)||null,all:async()=>({results:local.database.prepare(sql).all(...values)}),run:async()=>({meta:{changes:Number(local.database.prepare(sql).run(...values).changes)}})})}),batch:async statements=>{local.database.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());local.database.exec('COMMIT');return results;}catch(e){local.database.exec('ROLLBACK');throw e;}}};
  const store=new D1AccountStore(adapter); const first={title:'Cake',sourceUrl:'https://example.com/one',notes:'one',public:true}; const second={title:'Cake',sourceUrl:'https://example.com/two',notes:'two',public:true,primaryRecipeId:'first'};
  await store.saveRecipe('first','alice',first); await store.saveRecipe('second','alice',second); assert.equal(await store.getOwnedRecipe('first','bob'),null); assert.equal(await store.hasRecipeVariants('first','alice'),true);
  await store.createRecipePrimary('custom','first','alice',{...first,primaryRecipeId:''}); assert.equal((await store.getOwnedRecipe('first','alice')).primaryRecipeId,'custom'); assert.equal((await store.getOwnedRecipe('second','alice')).primaryRecipeId,'custom'); assert.equal((await store.getOwnedRecipe('second','alice')).notes,'two');
});
