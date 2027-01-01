const { test, expect } = require('@playwright/test');

test('reviews and saves batch recipes individually with sources and privacy', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username: 'batch' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByLabel('Import method').selectOption('batch');
  await page.getByLabel('Recipe batch JSON').fill(JSON.stringify([
    { title:'Cake', ingredients:'Flour', instructions:'Bake', sourceUrl:'https://example.com/cake', tags:['family'], public:false },
    { '@type':'Recipe', name:'Soup', recipeIngredient:['Tomato'], recipeInstructions:['Cook'], url:'https://example.com/soup' }
  ]));
  await page.getByRole('button', { name:'Review batch' }).click();
  await expect(page.getByLabel('Batch recipe name')).toHaveValue('Cake');
  await expect(page.getByLabel('Share this batch recipe publicly')).not.toBeChecked();
  await expect(page.getByLabel('Batch source URL')).toHaveValue('https://example.com/cake');
  await page.getByRole('button', { name:'Save recipe and continue' }).click();
  await expect(page.getByLabel('Batch recipe name')).toHaveValue('Soup');
  await page.getByLabel('Batch recipe name').fill('Tomato Soup');
  await page.getByRole('button', { name:'Save recipe and continue' }).click();
  await expect(page.getByText('Batch review complete.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name:/Private.*Cake/ })).toBeVisible();
  await expect(page.getByRole('button', { name:/Public.*Tomato Soup/ })).toBeVisible();
  await page.getByRole('button', { name:/Private.*Cake/ }).click();
  await expect(page.getByText('Tags: family')).toBeVisible();
  await expect(page.getByRole('link', { name:/View original recipe/ })).toHaveAttribute('href','https://example.com/cake');
});


test('bulk saves selected entries and leaves duplicates unchecked', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => { const auth=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'bulk'+Date.now(),password:'secure password 123'})}); if(!auth.ok)return auth.status; return (await fetch('/api/recipes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Cake',category:'',ingredients:'Flour',instructions:'Bake',notes:'',servings:'',time:'',sourceUrl:'https://example.com/cake',photo:'',public:true})})).status; })).toBe(201);
  await page.goto('/recipes'); await page.getByRole('button',{name:'+ Add a recipe'}).click();
  await page.getByLabel('Import method').selectOption('batch');
  await page.getByLabel('Recipe batch JSON').fill(JSON.stringify([{title:'Cake',ingredients:'Flour',instructions:'Bake'},{title:'Soup',ingredients:'Tomato',instructions:'Cook'},{title:'Soup',ingredients:'Onion',instructions:'Cook'}]));
  await page.getByRole('button',{name:'Review batch'}).click();
  const boxes=page.locator('.nest-batch-select'); await expect(boxes).toHaveCount(3);
  await expect(boxes.nth(0)).not.toBeChecked(); await expect(boxes.nth(1)).toBeChecked(); await expect(boxes.nth(2)).not.toBeChecked();
  await page.getByRole('button',{name:'Save selected recipes'}).click();
  await expect(page.locator('#nest-batch-report')).toHaveText('1 saved.');
  await page.reload();
  await expect(page.locator('.nest-card').filter({has:page.getByText('Soup',{exact:true})})).toHaveCount(1);
  await expect(page.locator('.nest-card').filter({has:page.getByText('Cake',{exact:true})})).toHaveCount(1);
});

test('bulk save reports failures without repeating successful imports', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'retry'+Date.now(),password:'secure password 123'})})).status)).toBe(201);
  await page.goto('/recipes'); await page.getByRole('button',{name:'+ Add a recipe'}).click(); await page.getByLabel('Import method').selectOption('batch');
  await page.getByLabel('Recipe batch JSON').fill(JSON.stringify([{title:'Good',ingredients:'Water',instructions:'Boil'},{title:'Bad',ingredients:'',instructions:'Bake'}]));
  await page.getByRole('button',{name:'Review batch'}).click();
  await page.getByRole('button',{name:'Save selected recipes'}).click();
  await expect(page.locator('#nest-batch-report')).toContainText('1 saved; 1 could not be saved');
  await expect(page.locator('.nest-batch-select').nth(0)).toBeDisabled();
  await page.getByRole('button',{name:'Save selected recipes'}).click();
  await expect(page.locator('#nest-batch-report')).toContainText('0 saved; 1 could not be saved');
  await page.reload(); await expect(page.getByRole('button',{name:/Good/})).toHaveCount(1);
});


test('warns before saving a likely duplicate and allows cancellation', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => { const auth=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'duplicate'+Date.now(),password:'secure password 123'})}); if(!auth.ok)return auth.status; return (await fetch('/api/recipes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Special cake',category:'',ingredients:'Flour',instructions:'Bake',notes:'',servings:'',time:'',sourceUrl:'',photo:'',public:false})})).status; })).toBe(201);
  await page.goto('/recipes'); await page.getByRole('button',{name:'+ Add a recipe'}).click();
  await page.getByLabel('Recipe name').fill('Special cake'); await page.getByLabel('Ingredients One per line').fill('Flour'); await page.getByLabel('Method One step per line').fill('Bake');
  await page.getByRole('button',{name:'Save recipe'}).click(); await page.locator('#nest-duplicate-cancel').click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Special cake');
  await page.getByRole('button',{name:'Cancel'}).click();
  await expect(page.locator('.nest-card').filter({has:page.getByText('Special cake',{exact:true})})).toHaveCount(1);
});
