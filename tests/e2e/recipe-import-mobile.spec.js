const { test, expect } = require('@playwright/test');

test('mobile import shows only the selected method and keeps the draft', async ({ page }) => {
  await page.setViewportSize({width:390,height:844}); await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'mobileimport'+Date.now(),password:'secure password 123'})})).status)).toBe(201);
  await page.goto('/recipes'); await page.getByRole('button',{name:'+ Add a recipe'}).click();
  await page.getByLabel('Recipe name').fill('My draft');
  const method=page.getByLabel('Import method');
  await expect(method).toHaveValue('');
  await expect(page.getByLabel('Recipe website URL')).toBeHidden();
  await method.selectOption('url'); await expect(page.getByLabel('Recipe website URL')).toBeVisible();
  await expect(page.getByLabel('Choose a photo')).toBeHidden();
  await method.selectOption('photo'); await expect(page.getByLabel('Choose a photo')).toBeVisible();
  await expect(page.getByLabel('Recipe website URL')).toBeHidden();
  await method.selectOption('batch'); await expect(page.getByLabel('Recipe batch JSON')).toBeVisible();
  await expect(page.getByLabel('Choose a photo')).toBeHidden();
  await method.selectOption(''); await expect(page.getByLabel('Recipe batch JSON')).toBeHidden();
  await expect(page.getByLabel('Recipe name')).toHaveValue('My draft');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
