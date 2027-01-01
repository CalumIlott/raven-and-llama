import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { handleAccountRequest } from '../../lib/account-api.mjs';
const require=createRequire(import.meta.url);const {LocalAccountStore}=require('../../lib/local-account-store.js');

test('family meal plans enforce per-person permissions and preserve private recipes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'meal-family-'));const store=new LocalAccountStore(dir);t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const call=(path,method='GET',body,cookie)=>handleAccountRequest(new Request('http://localhost'+path,{method,headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),store);
 const signup=async name=>{const r=await call('/api/auth/register','POST',{username:name,password:'secure password 123'});return {user:(await r.json()).user,cookie:r.headers.get('set-cookie').split(';')[0]};};
 const alice=await signup('plana'),bob=await signup('planb'),carol=await signup('planc');
 await call('/api/family','POST',{name:'Family'},alice.cookie);let r=await call('/api/family/invitations','POST',{},alice.cookie);let token=(await r.json()).token;assert.equal((await call('/api/family/accept','POST',{token},bob.cookie)).status,200);
 const recipe={title:'Secret pasta',category:'',ingredients:'Pasta',instructions:'Cook',notes:'secret notes',servings:'',time:'',sourceUrl:'',photo:'',public:false};const privateId=(await (await call('/api/recipes','POST',recipe,alice.cookie)).json()).recipe.id;
 const sharedId=(await (await call('/api/recipes','POST',{...recipe,title:'Family pasta',visibility:'family'},alice.cookie)).json()).recipe.id;
 const body={title:'Dinner plans',weekStart:'2026-12-28',entries:[{date:'2026-12-28',meal:'Dinner',text:'Takeout',recipeId:''},{date:'2026-12-29',meal:'Dinner',text:'',recipeId:privateId}]};
 assert.equal((await call('/api/meal-plans','POST',body)).status,401);assert.equal((await call('/api/meal-plans','POST',body,bob.cookie)).status,404);
 r=await call('/api/meal-plans','POST',body,alice.cookie);assert.equal(r.status,201);const plan=(await r.json()).plan;assert.equal((await call('/api/meal-plans/'+plan.id,'GET',null,bob.cookie)).status,404);
 assert.equal((await call('/api/meal-plans/'+plan.id+'/members/'+carol.user.id,'PUT',{permission:'view'},alice.cookie)).status,404);
 assert.equal((await call('/api/meal-plans/'+plan.id+'/members/'+bob.user.id,'PUT',{permission:'view'},alice.cookie)).status,200);
 r=await call('/api/meal-plans/'+plan.id,'GET',null,bob.cookie);const shared=(await r.json()).plan;assert.equal(shared.permission,'view');assert.equal(shared.entries[0].text,'Takeout');assert.equal(JSON.stringify(shared).includes('Secret pasta'),false);
 assert.equal((await call('/api/meal-plans/'+plan.id,'PUT',{...shared,title:'Changed'},bob.cookie)).status,403);assert.equal((await call('/api/meal-plans/'+plan.id+'/members/'+carol.user.id,'PUT',{permission:'edit'},bob.cookie)).status,403);
 assert.equal((await call('/api/meal-plans/'+plan.id+'/members/'+bob.user.id,'PUT',{permission:'edit'},alice.cookie)).status,200);
 const changed={...shared,title:'Changed',entries:[...shared.entries,{date:'2026-12-30',meal:'Lunch',recipeId:sharedId,text:''}]};r=await call('/api/meal-plans/'+plan.id,'PUT',changed,bob.cookie);assert.equal(r.status,200);assert.equal((await call('/api/meal-plans/'+plan.id,'PUT',{...shared,title:'Stale'},alice.cookie)).status,409);
 assert.equal((await call('/api/family/members/'+bob.user.id,'DELETE',null,alice.cookie)).status,200);assert.equal((await call('/api/meal-plans/'+plan.id,'GET',null,bob.cookie)).status,404);
 r=await call('/api/family/invitations','POST',{},alice.cookie);token=(await r.json()).token;await call('/api/family/accept','POST',{token},bob.cookie);assert.equal((await call('/api/meal-plans/'+plan.id,'GET',null,bob.cookie)).status,404);
});

test('D1 family meal-plan grants enforce membership and optimistic concurrency',async t=>{
 const {D1AccountStore}=await import('../../lib/d1-account-store.mjs');const dir=mkdtempSync(join(tmpdir(),'meal-d1-'));const local=new LocalAccountStore(dir);t.after(()=>{local.close();rmSync(dir,{recursive:true,force:true});});
 for(const id of ['alice','bob','carol'])local.database.prepare('INSERT INTO accounts (id,username,password_hash,created_at) VALUES (?,?,?,?)').run(id,id,'hash','today');
 const adapter={prepare:sql=>({bind:(...values)=>({first:async()=>local.database.prepare(sql).get(...values)||null,all:async()=>({results:local.database.prepare(sql).all(...values)}),run:async()=>({meta:{changes:Number(local.database.prepare(sql).run(...values).changes)}})})}),batch:async statements=>{local.database.exec('BEGIN');try{const out=[];for(const stmt of statements)out.push(await stmt.run());local.database.exec('COMMIT');return out;}catch(error){local.database.exec('ROLLBACK');throw error;}}};
 const store=new D1AccountStore(adapter);await store.createFamily('family','Family','alice');await store.createFamilyInvite('family','alice','hash',Date.now()+10000);await store.acceptFamilyInvite('hash','bob',Date.now());const data={title:'Week',weekStart:'2026-12-28',entries:[]};await store.createMealPlan('plan','alice',data);
 assert.equal(await store.updateMealPlanMember('plan','alice','carol','view'),false);assert.equal(await store.updateMealPlanMember('plan','alice','bob','view'),true);assert.equal((await store.getMealPlan('plan','bob')).permission,'view');assert.equal(await store.updateMealPlan('plan','bob',data,1),false);
 assert.equal(await store.updateMealPlanMember('plan','alice','bob','edit'),true);assert.equal(await store.updateMealPlan('plan','bob',data,1),true);assert.equal(await store.updateMealPlan('plan','bob',data,1),false);
 assert.equal(await store.removeFamilyMember('family','alice','bob'),true);assert.equal(await store.getMealPlan('plan','bob'),null);
});

test('leaving a family removes grants on plans owned by the departing member',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'meal-owner-leave-'));const store=new LocalAccountStore(dir);t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 for(const id of ['owner','planner','viewer'])store.database.prepare('INSERT INTO accounts (id,username,password_hash,created_at) VALUES (?,?,?,?)').run(id,id,'hash','today');
 store.createFamily('family','Family','owner');store.createFamilyInvite('family','owner','planner-invite',Date.now()+10000);store.acceptFamilyInvite('planner-invite','planner',Date.now());store.createFamilyInvite('family','owner','viewer-invite',Date.now()+10000);store.acceptFamilyInvite('viewer-invite','viewer',Date.now());
 store.createMealPlan('plan','planner',{title:'Week',weekStart:'2026-12-28',entries:[]});assert.equal(store.updateMealPlanMember('plan','planner','viewer','view'),true);assert.ok(store.getMealPlan('plan','viewer'));
 assert.equal(store.leaveFamily('family','planner'),true);assert.equal(store.getMealPlan('plan','viewer'),null);
 store.createFamilyInvite('family','owner','return-invite',Date.now()+10000);assert.equal(store.acceptFamilyInvite('return-invite','planner',Date.now()),true);assert.equal(store.getMealPlan('plan','viewer'),null);
});
