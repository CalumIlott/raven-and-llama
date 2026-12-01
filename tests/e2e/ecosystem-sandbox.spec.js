const { expect, test } = require('@playwright/test');
const { setupApp } = require('./support');

test('Pond Ecosystem Sandbox supports keyboard population changes and a five-day food-web challenge', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await setupApp(page);
  await page.goto('/learning-centre/science');
  await expect(page.getByRole('heading', { name: 'Science Lab', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Explore the Pond' }).click();

  await expect(page).toHaveURL('/learning-centre/science/ecosystem');
  await expect(page.getByRole('heading', { name: 'Pond Ecosystem Sandbox', exact: true })).toBeVisible();
  await expect(page.locator('.ecosystem-rules')).toContainText('simplified learning model');
  await expect(page.getByRole('heading', { name: 'Population over time' })).toBeVisible();
  const algaeTimeline = page.locator('.ecosystem-timeline__point--algae');
  await expect(algaeTimeline).toHaveCount(1);
  await expect(algaeTimeline.first()).toHaveAttribute('data-population', '12');

  const algaeCard = page.locator('.ecosystem-species--algae');
  const removeAlgae = algaeCard.getByRole('button', { name: 'Remove one algae group' });
  await removeAlgae.focus();
  await page.keyboard.press('Enter');
  await expect(algaeCard.locator('output')).toHaveText('11');
  await expect(algaeTimeline.first()).toHaveAttribute('data-population', '11');
  await expect(algaeCard.getByRole('button', { name: 'Remove one algae group' })).toBeFocused();

  for (let day = 0; day < 5; day += 1) {
    await page.getByRole('button', { name: 'Advance one day' }).click();
  }
  await expect(page.locator('#ecosystem-day-count')).toHaveText('5');
  await expect(algaeTimeline).toHaveCount(6);
  await expect(page.locator('#ecosystem-status')).toContainText('Goal reached!');
  await expect(page.locator('.ecosystem-goal-success')).toContainText('challenge complete');
  await expect(page.getByRole('button', { name: 'Advance one day' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.getByRole('button', { name: 'Reset pond' }).click();
  await expect(page.locator('#ecosystem-day-count')).toHaveText('0');
  await expect(algaeCard.locator('output')).toHaveText('12');
  await page.getByRole('button', { name: 'Back to Science Lab' }).click();
  await expect(page.getByRole('heading', { name: 'Science Lab', exact: true })).toBeVisible();
});

test('direct ecosystem route identifies an unstable population at the five-day checkpoint', async ({ page }) => {
  await setupApp(page);
  await page.goto('/learning-centre/science/ecosystem');
  await expect(page.getByRole('heading', { name: 'Pond Ecosystem Sandbox', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove one kingfisher group' }).click();

  for (let day = 0; day < 5; day += 1) {
    await page.getByRole('button', { name: 'Advance one day' }).click();
  }
  await expect(page.locator('#ecosystem-status')).toContainText('At least one group disappeared');
  await expect(page.locator('.ecosystem-goal-failure')).toContainText('Try again');
  await page.getByRole('button', { name: 'Reset pond' }).click();
  await expect(page.locator('.ecosystem-species--kingfishers output')).toHaveText('1');
});

test('pond snapshots let learners compare a changed run and reset', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setupApp(page);
  await page.goto('/learning-centre/science/ecosystem');
  await page.getByRole('button', { name: 'Advance one day' }).click();
  await page.getByRole('button', { name: 'Save snapshot for comparison' }).click();
  const comparison = page.getByRole('region', { name: 'Compare pond snapshots' });
  await expect(comparison).toContainText('Saved day 1');
  await expect(comparison).toContainText('Current day 1');
  await page.getByRole('button', { name: 'Reset pond' }).click();
  await expect(comparison).toContainText('Current day 0');
  await expect(comparison).toContainText('different days');
  await page.getByRole('button', { name: 'Remove one algae group' }).click();
  await page.getByRole('button', { name: 'Advance one day' }).click();
  await expect(comparison).toContainText('Current day 1');
  await expect(comparison.getByRole('row', { name: /Algae/ })).toContainText('11');
  await expect(comparison.getByRole('row', { name: /Algae/ })).toContainText('10');
  await page.getByRole('button', { name: 'Remove saved snapshot' }).focus();
  await page.keyboard.press('Enter');
  await expect(comparison).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save snapshot for comparison' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('pond population controls keep keyboard focus at both limits', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setupApp(page);
  await page.goto('/learning-centre/science/ecosystem');
  const remove = page.getByRole('button', { name: 'Remove one kingfisher group' });
  const add = page.getByRole('button', { name: 'Add one kingfisher group' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();
  await expect(page.locator('.ecosystem-species--kingfishers output')).toHaveText('0');
  for (let i = 0; i < 12; i++) await page.keyboard.press('Enter');
  await expect(remove).toBeFocused();
  await expect(page.locator('.ecosystem-species--kingfishers output')).toHaveText('12');
  await page.keyboard.press('Enter');
  await expect(remove).toBeFocused();
  await expect(page.locator('.ecosystem-species--kingfishers output')).toHaveText('11');
});

test('an absent fish population stays absent until it is reintroduced', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setupApp(page);
  await page.goto('/learning-centre/science/ecosystem');
  await page.getByRole('button', { name: 'Remove one kingfisher group' }).click();
  const removeFish = page.getByRole('button', { name: 'Remove one fish group' });
  await removeFish.click();
  await removeFish.click();
  await page.getByRole('button', { name: 'Advance one day' }).click();
  await expect(page.locator('.ecosystem-species--fish output')).toHaveText('0');
  await expect(page.locator('.ecosystem-timeline__point--fish').last()).toHaveAttribute('data-population', '0');
  await expect(page.locator('.ecosystem-rules')).toContainText('A group at zero cannot reproduce until a learner adds it back.');
  await page.getByRole('button', { name: 'Add one fish group' }).click();
  await expect(page.locator('.ecosystem-species--fish output')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Add one fish group' })).toBeFocused();
});

test('optional pond prediction compares a chosen group with the next model day', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setupApp(page);
  await page.goto('/learning-centre/science/ecosystem');
  const section = page.getByRole('region', { name: 'Predict the next day' });
  const population = section.getByLabel('Population group');
  const change = section.getByLabel('Expected change');
  await population.focus();
  await population.selectOption('algae');
  await expect(population).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(change).toBeFocused();
  await change.selectOption('increase');
  await expect(change).toBeFocused();
  await page.getByRole('button', { name: 'Remove one algae group' }).click();
  await expect(section.getByLabel('Population group')).toHaveValue('algae');
  await expect(section.getByLabel('Expected change')).toHaveValue('increase');
  await page.getByRole('button', { name: 'Advance one day' }).click();
  await expect(section).toContainText('Your prediction for Algae on day 1: increase');
  await expect(section).toContainText('model showed decrease (11 to 10 groups)');
  await expect(page.locator('#ecosystem-status')).toContainText('Prediction for Algae: increase; model result: decrease');
  await expect(section.getByLabel('Population group')).toHaveValue('');
  await page.getByRole('button', { name: 'Advance one day' }).click();
  await expect(section).not.toContainText('Your prediction for');
  await page.getByRole('button', { name: 'Reset pond' }).click();
  await expect(section.getByLabel('Expected change')).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
