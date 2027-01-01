import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { handleAccountRequest } from '../../lib/account-api.mjs';
const require=createRequire(import.meta.url); const {LocalAccountStore}=require('../../lib/local-account-store.js');

test('family invitations and recipe visibility preserve private recipes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-'));const store=new LocalAccountStore(dir);t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const call=(path,method='GET',body,cookie)=>handleAccountRequest(new Request('http://localhost'+path,{method,headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),store);
 const signup=async name=>{const r=await call('/api/auth/register','POST',{username:name,password:'secure password 123'});return {user:(await r.json()).user,cookie:r.headers.get('set-cookie').split(';')[0]};};
 const alice=await signup('familyalice'),bob=await signup('familybob'),carol=await signup('familycarol');
 const recipe={title:'Family soup',category:'',ingredients:'Water',instructions:'Boil',notes:'',servings:'',time:'',sourceUrl:'',photo:'',public:false};
 assert.equal((await call('/api/recipes','POST',{...recipe,visibility:'family'},alice.cookie)).status,400);
 const privateId=(await (await call('/api/recipes','POST',recipe,alice.cookie)).json()).recipe.id;
 assert.equal((await call('/api/family','POST',{name:'Our family'},alice.cookie)).status,201);
 const familyRecipe=(await (await call('/api/recipes','POST',{...recipe,title:'Shared soup',visibility:'family'},alice.cookie)).json()).recipe;
 assert.equal((await call('/api/family/invitations','POST',{},bob.cookie)).status,404);
 let r=await call('/api/family/invitations','POST',{},alice.cookie); const token=(await r.json()).token;
 assert.equal((await call('/api/family/accept','POST',{token},bob.cookie)).status,200); assert.equal((await call('/api/family/accept','POST',{token},carol.cookie)).status,404);
 const family=(await (await call('/api/family','GET',null,bob.cookie)).json()).family; assert.equal(family.members.length,2);
 const mine=(await (await call('/api/recipes','GET',null,bob.cookie)).json()).recipes; assert.equal(mine.some(x=>x.id===familyRecipe.id),true); assert.equal(mine.some(x=>x.id===privateId),false);
 assert.equal((await call('/api/recipes/'+familyRecipe.id+'/favourite','PUT',null,bob.cookie)).status,200); assert.equal((await call('/api/recipes/'+familyRecipe.id,'PUT',recipe,bob.cookie)).status,404);
 assert.equal((await call('/api/recipes','GET',null,carol.cookie)).status,200); assert.equal((await (await call('/api/recipes','GET',null,carol.cookie)).json()).recipes.some(x=>x.id===familyRecipe.id),false);
 assert.equal((await call('/api/family/members/'+bob.user.id,'DELETE',null,alice.cookie)).status,200); assert.equal((await (await call('/api/recipes','GET',null,bob.cookie)).json()).recipes.some(x=>x.id===familyRecipe.id),false);
 r=await call('/api/family/invitations','POST',{},alice.cookie);const revoked=(await r.json()).token; await call('/api/family/invitations','DELETE',null,alice.cookie); assert.equal((await call('/api/family/accept','POST',{token:revoked},carol.cookie)).status,404);
});
test('D1 family sharing is scoped and removal immediately ends access',async t=>{
 const {D1AccountStore}=await import('../../lib/d1-account-store.mjs');const dir=mkdtempSync(join(tmpdir(),'family-d1-'));const local=new LocalAccountStore(dir);t.after(()=>{local.close();rmSync(dir,{recursive:true,force:true});});
 for(const id of ['alice','bob','carol'])local.database.prepare('INSERT INTO accounts (id,username,password_hash,created_at) VALUES (?,?,?,?)').run(id,id,'hash','today');
 const adapter={prepare:sql=>({bind:(...values)=>({first:async()=>local.database.prepare(sql).get(...values)||null,all:async()=>({results:local.database.prepare(sql).all(...values)}),run:async()=>({meta:{changes:Number(local.database.prepare(sql).run(...values).changes)}})})}),batch:async statements=>{local.database.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());local.database.exec('COMMIT');return results;}catch(e){local.database.exec('ROLLBACK');throw e;}}};
 const store=new D1AccountStore(adapter);await store.createFamily('family','Our family','alice');assert.equal(await store.createFamilyInvite('family','alice','hash',Date.now()+10000),true);assert.equal(await store.acceptFamilyInvite('hash','bob',Date.now()),true);assert.equal(await store.acceptFamilyInvite('hash','carol',Date.now()),false);
 await store.saveRecipe('family-recipe','alice',{title:'Shared',visibility:'family',public:false}); await store.saveRecipe('private-recipe','alice',{title:'Private',visibility:'private',public:false});
 assert.deepEqual((await store.listRecipes('bob')).map(row=>row.id),['family-recipe']);assert.equal(await store.setRecipeFavourite('family-recipe','bob'),true);assert.equal((await store.listRecipes('carol')).length,0);
 assert.equal(await store.removeFamilyMember('family','alice','bob'),true);assert.equal((await store.listRecipes('bob')).length,0);
});

test('family-only recipe variants and custom primaries retain their visibility',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-variant-'));const store=new LocalAccountStore(dir);t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const call=(path,method='GET',body,cookie)=>handleAccountRequest(new Request('http://localhost'+path,{method,headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),store);
 const signup=async name=>{const r=await call('/api/auth/register','POST',{username:name,password:'secure password 123'});return r.headers.get('set-cookie').split(';')[0];};const alice=await signup('familyvariantowner'),bob=await signup('familyvariantmember');
 await call('/api/family','POST',{name:'Family'},alice);let r=await call('/api/family/invitations','POST',{},alice);await call('/api/family/accept','POST',{token:(await r.json()).token},bob);
 const source={title:'Shared cake',category:'',ingredients:'Flour',instructions:'Bake',notes:'Source notes',servings:'',time:'',sourceUrl:'https://example.com/source',photo:'',public:false,visibility:'family'};
 const original=(await (await call('/api/recipes','POST',source,alice)).json()).recipe; r=await call('/api/recipes/'+original.id+'/create-primary','POST',{},alice);assert.equal(r.status,201);const primary=(await r.json()).recipe;assert.equal(primary.visibility,'family');
 const other=(await (await call('/api/recipes','GET',null,bob)).json()).recipes;assert.equal(other.length,2);assert.equal(other.find(item=>item.id===original.id).primaryRecipeId,primary.id);assert.equal(other.find(item=>item.id===original.id).notes,'Source notes');
});
