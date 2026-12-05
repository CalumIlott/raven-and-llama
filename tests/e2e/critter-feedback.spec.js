const { expect, test } = require('@playwright/test');
const { setupApp } = require('./support');

test('catch and miss feedback remain visible across a target change', async ({ page }) => {
  await setupApp(page);
  await page.goto('/critter-catch');
  await page.clock.pauseAt(new Date());
  await page.getByRole('button', { name: 'Play 30-second round' }).click();
  await page.clock.runFor(840);
  await page.locator('#critter-catch-board button[aria-label="Empty burrow"]').first().click();
  await page.clock.runFor(10);
  await expect(page.locator('.critter-catch-feedback-miss')).toHaveCount(1);
  await page.clock.runFor(740);
  await expect(page.locator('.critter-catch-feedback-miss')).toHaveCount(0);
  await page.locator('#critter-catch-board button[aria-label^="Catch the"]').click();
  await expect(page.locator('.critter-catch-feedback-catch')).toHaveCount(1);
  await page.clock.runFor(749);
  await expect(page.locator('.critter-catch-feedback-catch')).toHaveCount(1);
  await page.clock.runFor(1);
  await expect(page.locator('.critter-catch-feedback-catch')).toHaveCount(0);
});
