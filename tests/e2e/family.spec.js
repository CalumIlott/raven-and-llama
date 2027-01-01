const {test,expect}=require('@playwright/test');
const signup = async (page,name) => { await page.goto('/'); const status=await page.evaluate(async name=>(await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,password:'secure password 123'})})).status,name); expect(status).toBe(201); await page.reload(); };
const openFamily = async page => { await page.locator('header [data-action="account-open"]').click(); await page.getByRole('button',{name:/Family & sharing/}).click(); await expect(page.getByRole('dialog',{name:'Family & sharing'})).toBeVisible(); };

test('family settings work from any hub and family-only recipes stay private',async({browser})=>{
 test.setTimeout(90000);const aliceContext=await browser.newContext(),bobContext=await browser.newContext();const alice=await aliceContext.newPage(),bob=await bobContext.newPage();
 await signup(alice,'familya'+Date.now());await signup(bob,'familyb'+Date.now());
 await alice.goto('/games');await openFamily(alice);await expect(alice.getByText(/Learning progress and account settings remain separate/)).toBeVisible();await alice.getByLabel('Family name').fill('Our kitchen');await alice.getByRole('button',{name:'Create family'}).click();await alice.getByRole('button',{name:'Create invitation link'}).click();await expect(alice.getByLabel('Invitation link',{exact:true})).toBeVisible();const invite=await alice.getByLabel('Invitation link',{exact:true}).inputValue();expect(new URL(invite).pathname).toBe('/');
 await bob.goto(invite);await expect(bob.getByLabel('Family invitation link')).toBeVisible();await bob.getByRole('button',{name:'Join family'}).click();await expect(bob.getByRole('heading',{name:'Our kitchen'})).toBeVisible();
 await alice.getByRole('button',{name:'Close account dialog'}).click();await alice.goto('/recipes');await alice.getByRole('button',{name:'+ Add a recipe'}).click();await alice.getByLabel('Recipe name').fill('Family secret soup');await alice.getByLabel('Ingredients One per line').fill('Water');await alice.getByLabel('Method One step per line').fill('Boil');await alice.getByLabel('Share privately with family').check();await expect(alice.getByLabel('Share this recipe publicly')).not.toBeChecked();await alice.getByRole('button',{name:'Save recipe'}).click();await expect(alice.getByRole('button',{name:/Family secret soup/})).toBeVisible();
 await bob.getByRole('button',{name:'Close account dialog'}).click();await bob.goto('/recipes');await expect(bob.getByRole('button',{name:/Family secret soup/})).toBeVisible();await bob.getByRole('button',{name:/Family secret soup/}).click();await expect(bob.locator('#nest-panel').getByText('Recipe · Family')).toBeVisible();
 for (const path of ['/','/learning-centre','/games','/recipes']) { await bob.goto(path); await openFamily(bob); await expect(bob.getByRole('heading',{name:'Our kitchen'})).toBeVisible(); await bob.getByRole('button',{name:'Close account dialog'}).click(); await expect(bob).toHaveURL(new RegExp(path === '/' ? '/$' : path + '$')); }
 await aliceContext.close();await bobContext.close();
});

test('legacy recipe invitation links survive sign-in and open account family settings',async({browser})=>{
 test.setTimeout(90000);const ownerContext=await browser.newContext(),guestContext=await browser.newContext();const owner=await ownerContext.newPage(),guest=await guestContext.newPage();const username='inviteguest'+Date.now();
 await signup(owner,'inviteowner'+Date.now());await owner.goto('/learning-centre');await openFamily(owner);await owner.getByLabel('Family name').fill('Invitation family');await owner.getByRole('button',{name:'Create family'}).click();await owner.getByRole('button',{name:'Create invitation link'}).click();await expect(owner.getByLabel('Invitation link',{exact:true})).toBeVisible();const link=new URL(await owner.getByLabel('Invitation link',{exact:true}).inputValue());link.pathname='/recipes';
 await signup(guest,username);await guest.evaluate(async()=>fetch('/api/auth/logout',{method:'POST'}));await guest.goto(link.href);await expect(guest.getByText('Sign in or create an account to accept your family invitation.')).toBeVisible();await guest.locator('#account-username').fill(username);await guest.locator('#account-password').fill('secure password 123');await guest.locator('#account-submit-button').click();await expect(guest.getByLabel('Family invitation link')).toBeVisible();await guest.getByRole('button',{name:'Join family'}).click();await expect(guest.getByRole('heading',{name:'Invitation family'})).toBeVisible();await expect(guest).not.toHaveURL(/family-invite/);await ownerContext.close();await guestContext.close();
});

test('family settings are readable in both themes on mobile',async({page})=>{
 const {findTextContrastFailures}=require('./recipe-contrast-support');
 await page.setViewportSize({width:390,height:844});await signup(page,'familycontrast'+Date.now());
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>window.ProfileManager.setTheme(theme),theme);await openFamily(page);
  expect(await findTextContrastFailures(page,'#account-family-view'),`${theme} family settings`).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(theme==='light'){await page.getByLabel('Family name').fill('Our family');await page.getByRole('button',{name:'Create family'}).click();await expect(page.getByRole('heading',{name:'Our family',exact:true})).toBeVisible();}
  else {await expect(page.getByRole('heading',{name:'Our family',exact:true})).toBeVisible();}
  expect(await findTextContrastFailures(page,'#account-family-view'),`${theme} family members`).toEqual([]);
  await page.getByRole('button',{name:'Close account dialog'}).click();
 }
});
