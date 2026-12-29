const { test, expect } = require('@playwright/test');

test('filters recipes and keeps favourites across reloads', async ({ page }) => {
  await page.goto('/');
  const status = await page.evaluate(async () => { const auth = await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'favs'+Date.now(),password:'secure password 123'})}); if (!auth.ok) return auth.status; const common = { notes:'',servings:'',time:'',sourceUrl:'',photo:'',public:true }; for (const recipe of [{ title:'Tomato soup', category:'Dinner', ingredients:'Tomato', instructions:'Cook', tags:['family'], cookMinutes:20 }, { title:'Cake', category:'Dessert', ingredients:'Flour', instructions:'Bake', tags:['party'] }]) { const res = await fetch('/api/recipes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...common,...recipe})}); if (!res.ok) return res.status; } return 201; });
  expect(status).toBe(201); await page.goto('/recipes');
  await page.getByRole('combobox', { name:'Category' }).selectOption('Dinner');
  await expect(page.getByRole('button', { name:/Tomato soup/ })).toBeVisible();
  await expect(page.getByRole('button', { name:/Cake/ })).toHaveCount(0);
  await page.getByRole('combobox', { name:'Tag' }).selectOption('family');
  await page.getByLabel('Search recipes').fill('tomato');
  await page.getByLabel('Maximum cooking time (minutes)').fill('19');
  await expect(page.getByRole('button', { name:/Tomato soup/ })).toHaveCount(0);
  await page.getByLabel('Maximum cooking time (minutes)').fill('20');
  await expect(page.getByRole('button', { name:/Tomato soup/ })).toBeVisible();
  await page.getByLabel('Search recipes').fill('');
  await page.getByLabel('Maximum cooking time (minutes)').fill('');
  await page.getByRole('combobox', { name:'Category' }).selectOption('');
  await page.getByRole('combobox', { name:'Tag' }).selectOption('party');
  await expect(page.getByRole('button', { name:/Cake/ })).toBeVisible();
  await page.getByRole('button', { name:/Cake/ }).click();
  await page.getByRole('button', { name:'☆ Add to favourites' }).click();
  await expect(page.getByRole('button', { name:'★ Remove from favourites' })).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await page.getByLabel('Favourites only').check();
  await expect(page.getByRole('button', { name:/Cake/ })).toBeVisible();
  await expect(page.getByRole('button', { name:/Tomato soup/ })).toHaveCount(0);
});
