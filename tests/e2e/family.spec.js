const {test,expect}=require('@playwright/test');

test('family members see family-only recipes while private recipes stay private',async({browser})=>{
 test.setTimeout(90000);
 const aliceContext=await browser.newContext(),bobContext=await browser.newContext();const alice=await aliceContext.newPage(),bob=await bobContext.newPage();
 const signup=async(page,name)=>{await page.goto('/');expect(await page.evaluate(async name=>(await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,password:'secure password 123'})})).status,name)).toBe(201);};
 await signup(alice,'familya'+Date.now());await signup(bob,'familyb'+Date.now());
 await alice.goto('/recipes');await alice.getByRole('button',{name:'Family sharing'}).click();await alice.getByLabel('Family name').fill('Our kitchen');await alice.getByRole('button',{name:'Create family'}).click();await alice.getByRole('button',{name:'Create invitation link'}).click();await expect(alice.getByLabel('Copy invitation link')).toBeVisible();const invite=await alice.getByLabel('Copy invitation link').inputValue();
 await bob.goto(invite);await expect(bob.getByLabel('Family invitation link')).toBeVisible();await bob.getByRole('button',{name:'Join family'}).click();await expect(bob.getByRole('heading',{name:'Our kitchen'})).toBeVisible();
 await alice.getByRole('button',{name:'Close'}).click();await alice.getByRole('button',{name:'+ Add a recipe'}).click();await alice.getByLabel('Recipe name').fill('Family secret soup');await alice.getByLabel('Ingredients One per line').fill('Water');await alice.getByLabel('Method One step per line').fill('Boil');await alice.getByLabel('Share privately with family').check();await expect(alice.getByLabel('Share this recipe publicly')).not.toBeChecked();await alice.getByRole('button',{name:'Save recipe'}).click();await expect(alice.getByRole('button',{name:/Family secret soup/})).toBeVisible();
 await bob.reload();await expect(bob.getByRole('button',{name:/Family secret soup/})).toBeVisible();await bob.getByRole('button',{name:/Family secret soup/}).click();await expect(bob.locator('#nest-panel').getByText('Recipe · Family')).toBeVisible();
 await aliceContext.close();await bobContext.close();
});


test('a signed-out invite recipient can sign in and then join',async({browser})=>{
 test.setTimeout(90000);const ownerContext=await browser.newContext(),guestContext=await browser.newContext();const owner=await ownerContext.newPage(),guest=await guestContext.newPage();const username='inviteguest'+Date.now();
 await owner.goto('/');await owner.evaluate(async()=>fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'inviteowner'+Date.now(),password:'secure password 123'})}));await owner.goto('/recipes');await owner.getByRole('button',{name:'Family sharing'}).click();await owner.getByLabel('Family name').fill('Invitation family');await owner.getByRole('button',{name:'Create family'}).click();await owner.getByRole('button',{name:'Create invitation link'}).click();await expect(owner.getByLabel('Copy invitation link')).toBeVisible();const invite=await owner.getByLabel('Copy invitation link').inputValue();
 await guest.goto('/');await guest.evaluate(async username=>{await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'secure password 123'})});await fetch('/api/auth/logout',{method:'POST'});},username);await guest.goto(invite);await expect(guest.getByText('Sign in to accept your family invitation.')).toBeVisible();
 await guest.evaluate(async username=>{await window.ProfileManager.login(username,'secure password 123');window.app.refreshCurrentView();},username);await expect(guest.getByLabel('Family invitation link')).toBeVisible();await guest.getByRole('button',{name:'Join family'}).click();await expect(guest.getByRole('heading',{name:'Invitation family'})).toBeVisible();await ownerContext.close();await guestContext.close();
});
