const { test, expect } = require('@playwright/test');

test('shares a meal plan with family using individual view and edit permissions', async ({ browser }) => {
  test.setTimeout(90000);
  const aliceContext=await browser.newContext(),bobContext=await browser.newContext();const alice=await aliceContext.newPage(),bob=await bobContext.newPage();
  const signup=async(page,name)=>{await page.goto('/');expect(await page.evaluate(async name=>(await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,password:'secure password 123'})})).status,name)).toBe(201);};
  await signup(alice,'planalice'+Date.now());await signup(bob,'planbob'+Date.now());
  await alice.goto('/recipes');await alice.getByRole('button',{name:'Family sharing'}).click();await alice.getByLabel('Family name').fill('Our family');await alice.getByRole('button',{name:'Create family'}).click();await alice.getByRole('button',{name:'Create invitation link'}).click();await expect(alice.getByLabel('Copy invitation link')).toBeVisible();const link=await alice.getByLabel('Copy invitation link').inputValue();
  await bob.goto(link);await bob.getByRole('button',{name:'Join family'}).click();await expect(bob.getByRole('heading',{name:'Our family'})).toBeVisible();
  await alice.getByRole('button',{name:'Close'}).click();await alice.getByRole('button',{name:'Meal plans'}).click();await alice.getByLabel('Plan name').fill('Family meals');await alice.getByLabel('Week starting').fill('2026-12-28');await alice.getByRole('button',{name:'Create meal plan'}).click();
  await alice.getByLabel('Custom meal',{exact:true}).fill('Takeout');await alice.getByRole('button',{name:'Add to plan'}).click();await alice.getByRole('button',{name:'Save changes'}).click();await expect(alice.getByText('Meal plan saved.')).toBeVisible();
  await alice.getByText('Share with family').click();await alice.getByLabel(/Permission for planbob/).selectOption('view');await expect(alice.getByText('Permission updated.')).toBeVisible();
  await bob.getByRole('button',{name:'Close'}).click();await bob.getByRole('button',{name:'Meal plans'}).click();await bob.getByRole('button',{name:/Family meals/}).click();await expect(bob.getByText('Takeout')).toBeVisible();await expect(bob.getByRole('button',{name:'Add to plan'})).toHaveCount(0);
  await alice.getByLabel(/Permission for planbob/).selectOption('edit');await expect(alice.getByText('Permission updated.')).toBeVisible();await bob.getByRole('button',{name:'← All meal plans'}).click();await bob.getByRole('button',{name:/Family meals/}).click();await bob.getByLabel('Custom meal',{exact:true}).fill('Eating out');await bob.getByRole('button',{name:'Add to plan'}).click();await bob.getByRole('button',{name:'Save changes'}).click();await expect(bob.getByText('Meal plan saved.')).toBeVisible();
  await alice.getByRole('button',{name:'← All meal plans'}).click();await alice.getByRole('button',{name:/Family meals/}).click();await expect(alice.getByText('Eating out')).toBeVisible();await aliceContext.close();await bobContext.close();
});
