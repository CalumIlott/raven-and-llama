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
