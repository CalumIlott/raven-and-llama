const { test, expect } = require('@playwright/test');
const { setupApp } = require('./support');

test('Number Builder lets learners remove one misplaced tile and finish their order', async ({ page }) => {
  await setupApp(page);
  await page.goto('/learning-centre/maths');
  await page.locator('[data-action="number-builder-start"][data-difficulty="easy"]').click();
  const order = await page.evaluate(() => window.app.numberBuilderGame.questions[0].correctOrder);
  for (const value of [order[0], order[2], order[1]]) {
    await page.locator('[data-action="number-builder-pick"][data-value="' + value + '"]').click();
  }
  const remove = page.getByRole('button', { name: 'Remove ' + order[2] + ' from position 2' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-action="number-builder-pick"][data-value="' + order[2] + '"]')).toBeFocused();
  await expect(page.locator('[aria-label="Your number order"]')).toContainText(String(order[1]));
  expect(await page.evaluate(() => [...window.app.numberBuilderGame.selected])).toEqual([order[0], order[1]]);
  await page.keyboard.press('Enter');
  await page.locator('[data-action="number-builder-pick"][data-value="' + order[3] + '"]').click();
  await page.getByRole('button', { name: 'Check order' }).click();
  await expect(page.locator('#number-builder-feedback')).toHaveClass(/is-correct/);
  await expect(page.locator('[data-action="number-builder-remove"]')).toHaveCount(0);
});
