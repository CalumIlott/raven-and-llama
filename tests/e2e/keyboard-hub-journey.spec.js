const { test, expect } = require('@playwright/test');
const { setupApp } = require('./support');

test.use({ reducedMotion: 'reduce' });

async function tabTo(page, target) {
  for (let count = 0; count < 120; count++) {
    if (await target.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test('keyboard users can reach Product Pair, recover from a mistake and exit', async ({ page }) => {
  test.setTimeout(120000);
  await setupApp(page);
  await tabTo(page, page.locator('#nav-btn-learning'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Raven & Llama Learning Centre', exact: true })).toBeVisible();
  await tabTo(page, page.getByRole('button', { name: 'Open Times Tables Dojo' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Times Tables Dojo', exact: true })).toBeVisible();
  await tabTo(page, page.getByRole('button', { name: /Play Product Pair Match Arcade/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Product Pair Match/ })).toBeVisible();

  let wrongPair;
  let correctPair;
  for (let round = 0; round < 10; round++) {
    const target = Number((await page.locator('#tt-target').textContent()).match(/\d+/)[0]);
    const cards = await page.locator('#tt-cards button').evaluateAll(elements => elements.map(element => ({ id: element.id, value: Number(element.textContent.trim()) })));
    const pairs = cards.flatMap((first, index) => cards.slice(index + 1).map(second => [first, second]));
    wrongPair = pairs.find(([first, second]) => first.value * second.value !== target);
    correctPair = pairs.find(([first, second]) => first.value * second.value === target);
    expect(correctPair).toBeTruthy();
    if (wrongPair) break;
    for (const card of correctPair) {
      await tabTo(page, page.locator('#' + card.id));
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('button', { name: 'Next product' })).toBeFocused();
    await page.keyboard.press('Enter');
  }
  expect(wrongPair, 'Expected a round with an incorrect pair').toBeTruthy();
  for (const card of wrongPair) {
    await tabTo(page, page.locator('#' + card.id));
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#tt-feedback')).toContainText('Try another pair');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await page.keyboard.press('Enter');
  for (const card of correctPair) {
    await tabTo(page, page.locator('#' + card.id));
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#tt-feedback')).toContainText('You found the target');
  await expect(page.getByRole('button', { name: 'Next product' })).toBeFocused();
  await tabTo(page, page.getByRole('button', { name: /Exit Arcade/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Times Tables Dojo', exact: true })).toBeFocused();
});
