const { expect, test } = require('@playwright/test');
const { findTextContrastFailures } = require('./recipe-contrast-support');

test('recipe collection and organised detail remain readable and usable in both themes on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(async () => {
    await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'detail' + Date.now(), password: 'secure password 123' }) });
    const response = await fetch('/api/recipes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Lemon and herb pasta', category: 'Dinner', ingredients: 'Pasta\nLemon\nFresh herbs', instructions: 'Boil the pasta\nMix in lemon and herbs\nServe warm', notes: 'Add more herbs to taste.', servings: '4', time: '', photo: '', prepMinutes: 10, cookMinutes: 20, sourceUrl: 'https://example.com/recipe', public: false, tags: ['quick'], sources: [{ label: 'Family cookbook', url: '' }], lineNotes: [{ section: 'ingredients', line: 'Lemon', note: 'Use unwaxed fruit' }] }) });
    if (!response.ok) throw new Error('Could not create recipe: ' + await response.text());
  });
  for (const theme of ['light', 'dark']) {
    await page.goto('/recipes');
    await page.evaluate(theme => window.ProfileManager.setTheme(theme), theme);
    await expect(page.getByRole('button', { name: /Lemon and herb pasta/ })).toBeVisible();
    expect(await findTextContrastFailures(page, '.nest-shell'), `${theme} collection`).toEqual([]);
    await page.getByRole('button', { name: /Lemon and herb pasta/ }).click();
    await expect(page.locator('#nest-detail-title')).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Method' })).toBeVisible();
    await expect(page.getByText('Note: Use unwaxed fruit')).toBeVisible();
    await expect(page.getByText('Family cookbook')).toBeVisible();
    await expect(page.getByRole('link', { name: /View original recipe/ })).toHaveAttribute('href', 'https://example.com/recipe');
    expect(await findTextContrastFailures(page, '.nest-shell'), `${theme} detail`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('button', { name: /Lemon and herb pasta/ })).toBeFocused();
    await page.getByRole('button', { name: '+ Add a recipe' }).click();
    expect(await findTextContrastFailures(page, '#nest-panel'), `${theme} recipe form`).toEqual([]);
    await page.locator('#nest-import-method').selectOption('photo');
    await page.locator('.nest-photo-advanced summary').click();
    expect(await findTextContrastFailures(page, '#nest-panel'), `${theme} photo import`).toEqual([]);
    await page.locator('#nest-import-method').selectOption('url');
    expect(await findTextContrastFailures(page, '#nest-panel'), `${theme} URL import`).toEqual([]);
    await page.locator('#nest-panel .nest-close').click();
    await page.getByRole('button', { name: 'Meal plans', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Meal plans' })).toBeVisible();
    expect(await findTextContrastFailures(page, '#nest-panel'), `${theme} meal plans`).toEqual([]);
  }
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.getByRole('button', { name: /Lemon and herb pasta/ }).click();
  const ingredients = await page.locator('.nest-detail-ingredients').boundingBox();
  const method = await page.locator('.nest-detail-method').boundingBox();
  expect(method.x).toBeGreaterThan(ingredients.x + ingredients.width);
});
