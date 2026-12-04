const { expect, test } = require('@playwright/test');
const { setupApp } = require('./support');

test('each subject and programme opens from the Learning Centre', async ({ page }) => {
  test.setTimeout(120000);
  await setupApp(page);
  const destinations = [
    ['maths-world', 'maths-world'], ['dojo', 'dojo'], ['times-tables', 'timetables'],
    ['spelling-home', 'spelling'], ['science-lab', 'science-lab'],
    ['geography-world', 'geography-world'], ['history-hub', 'history-discovery'],
    ['brain-power-hub', 'brain-power'], ['life-skills-party', 'life-skills-party'],
    ['telling-time', 'telling-time'], ['money-home', 'money']
  ];
  for (const [action, view] of destinations) {
    await page.goto('/learning-centre');
    const button = page.locator('#learning-modules-grid').locator('[data-action="' + action + '"]');
    await expect(button).toBeVisible();
    await button.click();
    await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe(view);
  }
});
