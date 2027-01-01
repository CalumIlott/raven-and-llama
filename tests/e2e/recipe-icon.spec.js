const { test, expect } = require('@playwright/test');

test('kitchen uses its current illustrated hub artwork on home and recipes', async ({ page }) => {
  await page.goto('/');
  const homeArt = page.locator('.home-kitchen-art');
  await expect(homeArt).toHaveAttribute('src', 'assets/nest-kitchen-new.png');
  await expect(homeArt).toBeVisible();
  await expect(homeArt).toHaveJSProperty('complete', true);
  expect(await homeArt.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.locator('.nest-home-card').click();
  await expect(page.locator('#header-brand-logo')).toHaveAttribute('src', 'assets/nest-kitchen-new.png');
  const heroArt = page.locator('.nest-hero img');
  await expect(heroArt).toHaveAttribute('src', 'assets/nest-kitchen-new.png');
  await expect(heroArt).toBeVisible();
  expect(await heroArt.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});
