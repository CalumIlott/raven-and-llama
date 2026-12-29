const { test, expect } = require('@playwright/test');

test('imports prep and cook times and filters recipes by duration', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => (await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'times'+Date.now(),password:'secure password 123'})})).status)).toBe(201);
  await page.goto('/recipes');
  await page.getByRole('button',{name:'+ Add a recipe'}).click();
  await page.route('**/api/recipes/import',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({recipe:{'@type':'Recipe',name:'Pudding',recipeIngredient:['Dates'],recipeInstructions:['Bake'],prepTime:'PT15M',cookTime:'PT35M',totalTime:'PT50M'},sourceUrl:'https://www.recipetineats.com/sticky-toffee-pudding/'})}));
  await page.getByText('Import from a recipe website').click();
  await page.getByLabel('Recipe website URL').fill('https://www.recipetineats.com/sticky-toffee-pudding/');
  await page.getByRole('button',{name:'Import from URL'}).click();
  await page.getByRole('button',{name:'Apply selected fields'}).click();
  await expect(page.getByLabel('Prep time (minutes)')).toHaveValue('15');
  await expect(page.getByLabel('Cook time (minutes)',{exact:true})).toHaveValue('35');
  await expect(page.getByLabel('Total time (minutes)',{exact:true})).toHaveValue('50');
  await page.getByLabel('Other time details').fill('Rest overnight');
  await page.getByRole('button',{name:'Save recipe'}).click();
  const card=page.getByRole('button',{name:/Pudding/}); await expect(card).toBeVisible();
  await page.getByLabel('Maximum cooking time (minutes)').fill('30'); await expect(card).toHaveCount(0);
  await page.getByLabel('Maximum cooking time (minutes)').fill('35'); await expect(card).toBeVisible();
  await page.getByLabel('Maximum total time (minutes)').fill('49'); await expect(card).toHaveCount(0);
  await page.getByLabel('Maximum total time (minutes)').fill('50'); await expect(card).toBeVisible();
  await card.click(); await expect(page.getByText(/Total 50 min.*Prep 15 min.*Cook 35 min/)).toBeVisible();
  await expect(page.getByText(/Rest overnight/)).toBeVisible();
  await page.getByRole('button',{name:'Edit recipe'}).click();
  await expect(page.getByLabel('Other time details')).toHaveValue('Rest overnight');
  await expect(page.getByLabel('Cook time (minutes)',{exact:true})).toHaveValue('35');
});
