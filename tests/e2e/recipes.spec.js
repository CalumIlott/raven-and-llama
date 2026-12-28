const { test, expect } = require('@playwright/test');

test('recipes can be imported, searched, edited and deleted by their owner', async ({ page }) => {
  await page.goto('/');
  const username = `cook${Date.now()}`;
  const status = await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username);
  expect(status).toBe(201);
  await page.goto('/recipes');
  await expect(page.getByRole('heading', { name: 'The Nest Kitchen' })).toBeVisible();
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await expect(page.getByLabel('Share this recipe publicly')).toBeChecked();
  await page.getByLabel('Share this recipe publicly').uncheck();
  await page.getByText('Capture a recipe from an open page').click();
  await expect(page.getByRole('link', { name: 'Extension installation instructions' })).toBeVisible();
  await page.getByText('Import recipe JSON or an AI transcription').click();
  await page.getByLabel('Recipe JSON').fill(JSON.stringify({ '@type': 'Recipe', name: 'Tomato Pasta', recipeCategory: 'Dinner', recipeIngredient: ['tomato', 'pasta'], recipeInstructions: [{ text: 'Cook together' }], url: 'https://example.com/recipe' }));
  await page.getByRole('button', { name: 'Fill form from JSON' }).click();
  await page.getByRole('button', { name: 'Apply selected fields' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Tomato Pasta');
  await page.getByRole('textbox', { name: 'Tags Comma-separated' }).fill('family, favourite');
  await page.getByLabel('Sources').fill('Family cookbook, page 8 |\nWebsite | https://example.com/inspiration');
  await page.getByLabel('Notes for individual lines').fill('ingredients | tomato | Use ripe tomatoes');
  await page.getByLabel('Photo', { exact: true }).setInputFiles('public/assets/raven-llama-home-logo.png');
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
  await expect(page.getByText('Note: Use ripe tomatoes')).toBeVisible();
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

test('URL import fills an editable recipe and retains its source', async ({ page }) => {
  await page.goto('/');
  const status = await page.evaluate(async () => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: `import${Date.now()}`, password: 'secure password 123' }) })).status);
  expect(status).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.route('**/api/recipes/import', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ recipe: { '@type': 'Recipe', name: 'Imported cake', recipeIngredient: ['Flour'], recipeInstructions: ['Bake'], notes: 'Use room-temperature butter.' }, sourceUrl: 'https://www.recipetineats.com/cake/#recipe' }) }));
  await page.getByLabel('Original recipe link').fill('https://example.com/earlier');
  await page.getByText('Import from a recipe website').click();
  await expect(page.getByText(/BBC Good Food, Jamie Oliver, and Budget Bytes/)).toBeVisible();
  await page.getByLabel('Recipe website URL').fill('https://www.recipetineats.com/cake/#recipe');
  await page.getByRole('button', { name: 'Import from URL' }).click();
  await expect(page.getByLabel('Apply Original recipe link')).not.toBeChecked();
  await expect(page.getByLabel('Apply Notes')).toBeChecked();
  await page.getByLabel('Apply Original recipe link').check();
  await page.getByRole('button', { name: 'Apply selected fields' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Imported cake');
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Use room-temperature butter.');
  await expect(page.getByLabel('Original recipe link')).toHaveValue('https://www.recipetineats.com/cake/#recipe');
  await expect(page.getByLabel('Sources')).toHaveValue(' | https://example.com/earlier\n | https://www.recipetineats.com/cake/#recipe');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('button', { name: /Public.*Imported cake/ })).toBeVisible();
});


test('import preview protects existing recipe fields', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:'preview' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await page.getByLabel('Recipe name').fill('My recipe');
  await page.getByLabel('Ingredients One per line').fill('Existing ingredient');
  await page.getByText('Import recipe JSON or an AI transcription').click();
  await page.getByLabel('Recipe JSON').fill(JSON.stringify({title:'New title', ingredients:'Flour', instructions:'Bake'}));
  await page.getByRole('button', { name:'Fill form from JSON' }).click();
  await expect(page.getByLabel('Apply Recipe name')).not.toBeChecked();
  await expect(page.getByLabel('Apply Ingredients')).not.toBeChecked();
  await expect(page.getByLabel('Apply Method')).toBeChecked();
  await page.getByLabel('Apply Ingredients').check();
  await page.getByRole('button', { name:'Apply selected fields' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('My recipe');
  await expect(page.getByLabel('Ingredients One per line')).toHaveValue('Flour');
  await expect(page.getByLabel('Method One step per line')).toHaveValue('Bake');
});
