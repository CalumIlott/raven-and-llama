const { test, expect } = require('@playwright/test');
const { setupApp } = require('./support');

test('Product Pair Match explains a wrong pair and lets learners retry the same target', async ({ page }) => {
  await setupApp(page);
  await page.goto('/timetables');
  await page.evaluate(() => {
    const numbers = [2, 3, 4, 5, 6, 7, 8, 9];
    window.QuestionGenerator.randomInt = () => numbers.shift();
    window.QuestionGenerator.shuffle = values => values;
  });
  await page.getByRole('button', { name: /Play Product Pair Match Arcade/ }).click();
  await expect(page.locator('#tt-target')).toContainText('6');
  await page.locator('#tt-card-0').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tt-card-0')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('#tt-card-0')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Enter');
  await page.locator('#tt-card-2').click();
  await expect(page.locator('#tt-feedback')).toContainText('2 × 4 = 8');
  const retry = page.getByRole('button', { name: 'Try again', exact: true });
  await expect(retry).toBeFocused();
  await page.waitForTimeout(900);
  await expect(page.locator('#tt-target')).toContainText('6');
  await page.keyboard.press('Enter');
  await expect(page.locator('#tt-card-0')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('#tt-card-1').click();
  await expect(page.locator('#tt-feedback')).toContainText('2 × 3 = 6');
  await expect(page.locator('#tt-score')).toHaveText('15');
  await expect(page.getByRole('button', { name: 'Next product', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tt-target')).toContainText('42');
  await expect(page.locator('#tt-card-0')).toBeFocused();
});
