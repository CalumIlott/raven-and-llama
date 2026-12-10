const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const popupPath = path.resolve(__dirname, '../../extensions/nest-recipe-capture');

test('capture popup copies recipe data only after the user clicks', async ({ page }) => {
  await page.goto('about:blank');
  await page.setContent(fs.readFileSync(path.join(popupPath, 'popup.html'), 'utf8'));
  await page.evaluate(() => {
    window.copiedRecipe = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copiedRecipe = value; } }, configurable: true });
    window.chrome = { tabs: { query: async () => [{ id: 1 }] }, scripting: { executeScript: async () => [{ result: '{"name":"Cake"}' }] } };
  });
  await page.addScriptTag({ path: path.join(popupPath, 'popup.js') });
  expect(await page.evaluate(() => window.copiedRecipe)).toBeNull();
  await page.getByRole('button', { name: 'Copy recipe' }).click();
  await expect(page.getByRole('status')).toContainText('Copied.');
  expect(await page.evaluate(() => window.copiedRecipe)).toBe('{"name":"Cake"}');
});
