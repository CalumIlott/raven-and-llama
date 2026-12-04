const { expect, test } = require('@playwright/test');
const { setupApp } = require('./support');

test('plant cycle cards explain the stages and keyboard users can retry and complete', async ({ page }) => {
  await setupApp(page);
  await page.goto('/learning-centre/science');
  await expect(page.getByRole('heading', { name: 'Plant Life Cycle', exact: true })).toHaveCount(1);
  await page.locator('[data-action="plant-life-cycle-start"]').click();
  await expect(page.locator('[data-cycle-stage-id]')).toHaveCount(6);

  await page.locator('[data-cycle-stage-id="germination"]').click();
  await expect(page.locator('#plant-life-cycle-fact')).toContainText('During germination, a root begins to grow');

  const incorrectOrder = [
    'seedling',
    'seed',
    'germination',
    'mature-flowering-plant',
    'fruit-and-seed-production',
    'seed-dispersal'
  ];
  for (const [positionIndex, stageId] of incorrectOrder.entries()) {
    const stage = page.locator(`[data-cycle-stage-id="${stageId}"]`);
    await stage.focus();
    await stage.press('Enter');
    const position = page.locator(`[data-cycle-position-index="${positionIndex}"]`);
    await position.focus();
    await position.press('Enter');
  }
  await page.locator('[data-action="plant-life-cycle-submit"]').click();
  await expect(page.locator('#plant-life-cycle-feedback')).toContainText(
    'After seed dispersal, a new cycle begins with Seed; Seedling belongs later.'
  );
  await expect(page.locator('#plant-life-cycle-feedback')).toContainText(
    'After Seed, Germination comes next, not Seed.'
  );
  await expect(page.locator('#plant-life-cycle-feedback')).toContainText(
    'After Germination, Seedling comes next, not Germination.'
  );

  for (const [stageId, positionIndex] of [['seed', 0], ['germination', 1], ['seedling', 2]]) {
    const stage = page.locator(`[data-cycle-stage-id="${stageId}"]`);
    await stage.focus();
    await stage.press('Enter');
    const position = page.locator(`[data-cycle-position-index="${positionIndex}"]`);
    await position.focus();
    await position.press('Enter');
  }
  await page.locator('[data-action="plant-life-cycle-submit"]').click();
  await expect(page.getByRole('heading', { name: 'Plant Life Cycle Complete!', exact: true })).toBeVisible();
  await expect(page.locator('#header-stars-count')).toHaveText('6');

  const activity = await page.evaluate(() => ({
    id: window.app.plantLifeCycleActivityEngine.definition.id,
    skillId: window.app.plantLifeCycleActivityEngine.definition.skillId,
    status: window.app.plantLifeCycleActivityEngine.status
  }));
  expect(activity).toEqual({
    id: 'science-plant-life-cycle-order',
    skillId: 'science_plant_life_cycle',
    status: 'complete'
  });
  await page.getByRole('button', { name: 'Return to Science Lab', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Science Lab', exact: true })).toBeVisible();
});

test('plant stages can be dragged and moved without duplicates', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chromium', 'Touch devices use tap-to-place controls instead of native drag-and-drop.');
  await page.setViewportSize({ width: 1280, height: 1200 });
  await setupApp(page);
  await page.goto('/learning-centre/science');
  await page.locator('[data-action="plant-life-cycle-start"]').click();
  const firstPosition = page.locator('[data-cycle-position-index="0"]');
  await firstPosition.scrollIntoViewIfNeeded();
  const seed = page.locator('[data-cycle-stage-id="seed"]');
  await expect(seed).toHaveCSS('cursor', 'grab');
  await seed.dragTo(firstPosition);

  await expect(firstPosition).toContainText('Seed');
  await page.locator('[data-cycle-stage-id="seed"]').dragTo(page.locator('[data-cycle-position-index="3"]'));
  await expect(page.locator('[data-cycle-position-index="0"]')).toContainText('Empty');
  await expect(page.locator('[data-cycle-position-index="3"]')).toContainText('Seed');
  const placements = await page.evaluate(() => window.app.plantLifeCycleGame.placements);
  expect(placements.filter(stageId => stageId === 'seed')).toHaveLength(1);
});

test.describe('plant cycle touch placement', () => {
  test.use({ hasTouch: true });

  test('learners can tap each stage and its position', async ({ page }) => {
    await setupApp(page);
    await page.goto('/learning-centre/science');
    await page.locator('[data-action="plant-life-cycle-start"]').tap();

    const stageOrder = [
      'seed',
      'germination',
      'seedling',
      'mature-flowering-plant',
      'fruit-and-seed-production',
      'seed-dispersal'
    ];
    for (const [positionIndex, stageId] of stageOrder.entries()) {
      await page.locator(`[data-cycle-stage-id="${stageId}"]`).tap();
      await page.locator(`[data-cycle-position-index="${positionIndex}"]`).tap();
    }

    await page.locator('[data-action="plant-life-cycle-submit"]').tap();
    await expect(page.getByRole('heading', { name: 'Plant Life Cycle Complete!', exact: true })).toBeVisible();
  });
});

test('plant life cycle keeps keyboard focus during selection and placement', async ({ page }) => {
  test.setTimeout(90000);
  await setupApp(page);
  await page.goto('/learning-centre/science');
  await page.getByRole('button', { name: 'Explore Plant Life Cycle' }).click();
  const card = page.locator('[data-cycle-stage-id]').first();
  await expect(card).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(card).toBeFocused();
  const slot = page.locator('[data-cycle-position-index="0"]');
  for (let i = 0; i < 24 && !await slot.evaluate(element => element === document.activeElement); i++) await page.keyboard.press('Tab');
  await expect(slot).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(slot).toBeFocused();
  await expect(slot).not.toContainText('Empty');
  const focusByTab = async locator => {
    for (let i = 0; i < 80 && !await locator.evaluate(element => element === document.activeElement); i++) await page.keyboard.press('Tab');
    await expect(locator).toBeFocused();
  };
  const ids = ['seed', 'germination', 'seedling', 'mature-flowering-plant', 'fruit-and-seed-production', 'seed-dispersal'];
  const arrange = async order => {
    for (const [index, id] of order.entries()) {
      const stage = page.locator(`[data-cycle-stage-id="${id}"]`);
      const position = page.locator(`[data-cycle-position-index="${index}"]`);
      await focusByTab(stage);
      await page.keyboard.press('Enter');
      await expect(stage).toBeFocused();
      await focusByTab(position);
      await page.keyboard.press('Enter');
      await expect(position).toBeFocused();
    }
    await focusByTab(page.getByRole('button', { name: 'Check Life Cycle Order' }));
    await page.keyboard.press('Enter');
  };
  await arrange([...ids].reverse());
  await expect(page.locator('#plant-life-cycle-feedback')).toBeFocused();
  await arrange(ids);
  await expect(page.getByRole('heading', { name: 'Plant Life Cycle Complete!' })).toBeFocused();
});
