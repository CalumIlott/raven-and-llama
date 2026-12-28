const { test, expect } = require('@playwright/test');

test('restores a recipe draft after reload and clears it after saving', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username: 'draft' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await page.getByLabel('Recipe name').fill('Family soup');
  await page.getByLabel('Ingredients One per line').fill('Tomato');
  await page.getByLabel('Method One step per line').fill('Cook');
  await page.getByLabel('Share this recipe publicly').uncheck();
  await page.reload();
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await expect(page.getByText(/Recovered an unsaved draft/)).toBeVisible();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Family soup');
  await expect(page.getByLabel('Share this recipe publicly')).not.toBeChecked();
  await page.getByRole('button', { name:'Save recipe' }).click();
  await expect(page.getByRole('button', { name:/Private.*Family soup/ })).toBeVisible();
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('');
});

test('discarding a draft restores the original blank form', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username: 'discard' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await page.getByLabel('Recipe name').fill('Not needed');
  await page.getByRole('button', { name:'Discard recovered draft' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('');
});
