const {test,expect}=require('@playwright/test');
for(const width of [320, 390, 1280]) test(`recipe navigation is visible and marked current at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:850});await page.goto('/');const nav=page.getByRole('navigation',{name:'Main navigation'});const button=nav.getByRole('button',{name:'Recipes'});await expect(button).toBeVisible();
 const bounds=await nav.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));expect(bounds.scroll).toBeLessThanOrEqual(bounds.client);expect(bounds.left).toBeGreaterThanOrEqual(0);expect(bounds.right).toBeLessThanOrEqual(width);
 await button.click();await expect(page).toHaveURL(/\/recipes$/);await expect(page.getByRole('heading',{name:'The Nest Kitchen'})).toBeVisible();await expect(button).toHaveAttribute('aria-current','page');await nav.getByRole('button',{name:'Home'}).click();await expect(button).not.toHaveAttribute('aria-current','page');
});
