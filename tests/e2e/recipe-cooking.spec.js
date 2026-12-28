const { test, expect } = require('@playwright/test');

test('cooking view checks ingredients, navigates steps and handles wake lock', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:'cookview' + Date.now(), password:'secure password 123'}) })).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button', { name:'+ Add a recipe' }).click();
  await page.getByLabel('Recipe name').fill('Dinner');
  await page.getByLabel('Ingredients One per line').fill('Tomato\nPasta');
  await page.getByLabel('Method One step per line').fill('Chop tomato\nBoil pasta');
  await page.getByLabel('Notes for individual lines').fill('instructions | Boil pasta | Add salt');
  await page.getByRole('button', { name:'Save recipe' }).click();
  await page.getByRole('button', { name:/Dinner/ }).click();
  await page.getByRole('button', { name:'Start cooking' }).click();
  await page.getByLabel('Tomato').check();
  await expect(page.getByLabel('Tomato')).toBeChecked();
  await expect(page.getByText('Step 1 of 2')).toBeVisible();
  await page.getByRole('button', { name:'Next step' }).click();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await expect(page.getByText('Note: Add salt')).toBeVisible();
  await expect(page.getByRole('button', { name:'Next step' })).toBeDisabled();
  await page.getByRole('button', { name:'Previous step' }).click();
  await expect(page.getByText('Chop tomato')).toBeVisible();
  await page.getByRole('button', { name:'Keep screen awake' }).click();
  await expect(page.locator('#nest-awake-status')).not.toBeEmpty();
  await page.getByRole('button', { name:'Back to recipe' }).click();
  await expect(page.getByRole('button', { name:'Start cooking' })).toBeVisible();
});
