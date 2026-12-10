const { test, expect } = require('@playwright/test');

test('reads a printed recipe photo on device and offers the advanced cloud option', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const username = `photo${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByText('Read a recipe photo').click();
  await expect(page.getByRole('button', { name: 'Read on this device (free)' })).toBeVisible();
  await expect(page.getByText('Advanced: cloud vision (limited)')).toBeVisible();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 900;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black'; ctx.font = 'bold 70px sans-serif';
    ['CAKE', 'Ingredients', '2 eggs', '1 cup flour', 'Method', 'Mix well', 'Bake for 30 minutes'].forEach((line, index) => ctx.fillText(line, 60, 110 + index * 105));
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'recipe.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  let cloudCalls = 0;
  await page.route('**/api/recipes/photo', async route => { cloudCalls++; await route.abort(); });
  await page.getByRole('button', { name: 'Read on this device (free)' }).click();
  await expect(page.locator('#nest-photo-status')).toContainText('Read on this device', { timeout: 90000 });
  await expect(page.getByRole('textbox', { name: 'Ingredients One per line' })).toHaveValue(/eggs/i);
  await expect(page.getByRole('textbox', { name: 'Method One step per line' })).toHaveValue(/bake/i);
  expect(cloudCalls).toBe(0);
  await expect(page.getByLabel('Or take a photo')).toHaveAttribute('capture', 'environment');
});

test('advanced cloud vision is opt-in and fills an editable draft', async ({ page }) => {
  await page.goto('/');
  const username = `vision${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByText('Read a recipe photo').click();
  let calls = 0;
  await page.route('**/api/recipes/photo', async route => { calls++; await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ recipe: { title: 'Family cake', ingredients: 'Flour', instructions: 'Bake', notes: '', servings: '', time: '' } }) }); });
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 20; c.height = 20; return c.toDataURL('image/png').split(',')[1]; });
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'recipe.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  expect(calls).toBe(0);
  await page.getByText('Advanced: cloud vision (limited)').click();
  await expect(page.getByText(/five attempts per UTC day/)).toBeVisible();
  await page.getByRole('button', { name: 'Read with cloud vision' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Family cake');
  expect(calls).toBe(1);
  await expect(page.getByRole('button', { name: 'Save recipe' })).toBeVisible();
});
