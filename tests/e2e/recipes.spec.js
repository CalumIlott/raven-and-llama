const { test, expect } = require('@playwright/test');

test('recipes can be imported, searched, edited and deleted by their owner', async ({ page }) => {
  await page.goto('/');
  const username = `cook${Date.now()}`;
  const status = await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username);
  expect(status).toBe(201);
  await page.goto('/recipes');
  await expect(page.getByRole('heading', { name: 'The Nest Kitchen' })).toBeVisible();
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByText('Import recipe JSON or an AI transcription').click();
  await page.getByLabel('Recipe JSON').fill(JSON.stringify({ '@type': 'Recipe', name: 'Tomato Pasta', recipeCategory: 'Dinner', recipeIngredient: ['tomato', 'pasta'], recipeInstructions: [{ text: 'Cook together' }], url: 'https://example.com/recipe' }));
  await page.getByRole('button', { name: 'Fill form from JSON' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Tomato Pasta');
  await page.getByLabel('Tags').fill('family, favourite');
  await page.getByLabel('Sources').fill('Family cookbook, page 8 |\nWebsite | https://example.com/inspiration');
  await page.getByLabel('Photo').setInputFiles('public/assets/raven-llama-home-logo.png');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  const card = page.getByRole('button', { name: /Tomato Pasta/ });
  await expect(card).toBeVisible();
  for (const search of ['dinner', 'tomato', 'pasta', 'favourite']) {
    await page.getByLabel('Search recipes').fill(search);
    await expect(card).toBeVisible();
  }
  await page.evaluate(() => window.app.logoutAccount());
  await expect(card).toHaveCount(0);
  await page.evaluate(async username => { await window.ProfileManager.login(username, 'secure password 123'); window.app.refreshCurrentView(); }, username);
  await expect(card).toBeVisible();
  await page.getByLabel('Search recipes').fill('chocolate');
  await expect(card).toHaveCount(0);
  await page.getByLabel('Search recipes').clear();
  await card.click();
  await expect(page.locator('.nest-detail-photo')).toBeVisible();
  await expect(page.getByText('Family cookbook, page 8')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://example.com/inspiration');
  await expect(page.getByRole('link', { name: /View original recipe/ })).toHaveAttribute('href', 'https://example.com/recipe');
  await page.getByRole('button', { name: 'Edit recipe' }).click();
  await page.getByLabel('Share this recipe publicly').check();
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('button', { name: /Public.*Tomato Pasta/ })).toBeVisible();
  await page.getByRole('button', { name: /Tomato Pasta/ }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete recipe' }).click();
  await expect(card).toHaveCount(0);
});
