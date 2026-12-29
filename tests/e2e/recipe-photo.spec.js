const { test, expect } = require('@playwright/test');

test('reads a printed recipe photo on device and offers the advanced cloud option', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const username = `photo${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByLabel('Import method').selectOption('photo');
  await expect(page.getByRole('button', { name: 'Read photo on this device (free)' })).toBeDisabled();
  await expect(page.getByText('Advanced: cloud vision (limited)')).toBeVisible();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 900;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black'; ctx.font = 'bold 70px sans-serif';
    ['CAKE', 'Ingredients', '2 eggs', '1 cup flour', 'Method', 'Mix well', 'Bake for 30 minutes'].forEach((line, index) => ctx.fillText(line, 60, 110 + index * 105));
    return canvas.toDataURL('image/png').split(',')[1];
  });
  let cloudCalls = 0;
  const coreRequests = [];
  page.on('request', request => {
    if (request.url().includes('/js/vendor/ocr/tesseract-core-')) coreRequests.push(request.url());
  });
  // Match the browser capability probe used by the Tesseract worker.
  const relaxedSimd = await page.evaluate(() => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11])));
  await page.route('**/api/recipes/photo', async route => { cloudCalls++; await route.abort(); });
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'recipe.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('#nest-photo-status')).toContainText('Photo ready');
  await page.getByRole('button', { name:'Read photo on this device (free)' }).click();
  await expect(page.locator('#nest-photo-status')).toContainText('Reading complete', { timeout: 90000 });
  await expect(page.getByRole('button', { name: 'Read photo on this device (free)' })).toBeEnabled();
  await page.getByRole('button', { name: 'Apply selected fields' }).click();
  await expect(page.getByRole('textbox', { name: 'Ingredients One per line' })).toHaveValue(/eggs/i);
  await expect(page.getByRole('textbox', { name: 'Method One step per line' })).toHaveValue(/bake/i);
  expect(cloudCalls).toBe(0);
  expect(coreRequests).toHaveLength(1);
  if (relaxedSimd) expect(coreRequests[0]).toContain('/tesseract-core-relaxedsimd-lstm.wasm.js');
  await expect(page.getByLabel('Or take a photo')).toHaveAttribute('capture', 'environment');
});

test('advanced cloud vision is opt-in and fills an editable draft', async ({ page }) => {
  await page.goto('/');
  const username = `vision${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByLabel('Import method').selectOption('photo');
  let calls = 0;
  await page.route('**/api/recipes/photo', async route => { calls++; await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ recipe: { title: 'Family cake', ingredients: 'Flour', instructions: 'Bake', notes: '', servings: '', time: '1 hr 20 min' } }) }); });
  await page.evaluate(() => { window.RecipePhoto.readOnDevice = async () => ({ text: 'Ingredients\nFlour\nMethod\nBake', recipe: { ingredients: 'Flour', instructions: 'Bake' } }); });
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 20; c.height = 20; return c.toDataURL('image/png').split(',')[1]; });
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'recipe.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('#nest-photo-status')).toContainText('Photo ready');
  await page.getByRole('button', { name:'Read photo on this device (free)' }).click();
  await expect(page.locator('#nest-photo-status')).toContainText('Reading complete');
  expect(calls).toBe(0);
  await page.getByText('Advanced: cloud vision (limited)').click();
  await expect(page.getByText(/five attempts per UTC day/)).toBeVisible();
  await page.getByRole('button', { name: 'Read with cloud vision' }).click();
  await page.getByRole('button', { name: 'Apply selected fields' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Family cake');
  await expect(page.getByLabel('Total time (minutes)', { exact: true })).toHaveValue('80');
  expect(calls).toBe(1);
  await expect(page.getByRole('button', { name: 'Save recipe' })).toBeVisible();
});


test('returning from a photo picker preserves the recipe draft', async ({ page }) => {
  await page.goto('/');
  const username = `picker${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByLabel('Recipe name').fill('Unfinished cake');
  await page.getByLabel('Import method').selectOption('photo');
  await page.evaluate(() => window.ProfileManager.refreshSession());
  await expect(page.getByLabel('Recipe name')).toHaveValue('Unfinished cake');
  await expect(page.getByLabel('Choose a photo')).toBeVisible();
});


test('photo selection gives clear errors and supports retry on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const username = `mobilephoto${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByLabel('Import method').selectOption('photo');
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'wrong.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await expect(page.locator('#nest-photo-status')).toContainText('Choose an image under 25 MB');
  await expect(page.getByRole('button', { name: 'Read photo on this device (free)' })).toBeDisabled();
  await expect(page.getByText('Advanced: cloud vision (limited)')).toBeVisible();
  const overflow = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth, elements: Array.from(document.querySelectorAll('body *')).filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => el.tagName + '.' + el.className).slice(0, 12) }));
  expect(overflow.documentWidth, JSON.stringify(overflow)).toBeLessThanOrEqual(overflow.width);
});


test('an expired session closes the recipe draft on refresh', async ({ page }) => {
  await page.goto('/');
  const username = `expiredphoto${Date.now()}`;
  expect(await page.evaluate(async username => (await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secure password 123' }) })).status, username)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.route('**/api/auth/session', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
  await page.evaluate(() => window.ProfileManager.refreshSession());
  await expect(page.getByRole('button', { name: 'Sign in to add recipes' })).toBeVisible();
  await expect(page.getByLabel('Recipe name')).toHaveCount(0);
});


test('prepares and previews rotated and cropped photos on device', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:'adjust' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await page.getByLabel('Import method').selectOption('photo');
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 100; c.height = 50; return c.toDataURL('image/png').split(',')[1]; });
  await page.getByLabel('Choose a photo').setInputFiles({ name:'recipe.png', mimeType:'image/png', buffer:Buffer.from(png,'base64') });
  await expect(page.locator('#nest-photo-status')).toContainText('Photo ready');
  await expect(page.getByAltText('Prepared recipe photo')).toHaveJSProperty('naturalWidth',100);
  await page.getByRole('button', { name:'Rotate right' }).click();
  await expect(page.locator('#nest-photo-status')).toContainText('Photo ready');
  await expect(page.getByAltText('Prepared recipe photo')).toHaveJSProperty('naturalWidth',50);
  await page.getByText('Crop photo edges').click();
  await page.getByLabel('Left %').fill('20');
  await page.getByLabel('Left %').blur();
  await expect(page.locator('#nest-photo-status')).toContainText('Photo ready');
  await expect(page.getByAltText('Prepared recipe photo')).toHaveJSProperty('naturalWidth',40);
});
