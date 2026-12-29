const { defineConfig, devices } = require('@playwright/test');
const os = require('node:os');
const path = require('node:path');

const port = Number(process.env.E2E_PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;
const dataDirectory = path.join(os.tmpdir(), `raven-llama-e2e-${process.pid}`);
const outputDirectory = process.platform === 'win32'
  ? process.env.PLAYWRIGHT_OUTPUT_DIR || path.join(os.tmpdir(), `raven-llama-playwright-${process.pid}`)
  : path.join(__dirname, 'test-results');
process.env.RAVEN_TEST_DATA_DIR = dataDirectory;

module.exports = defineConfig({
  testDir: './tests/e2e',
  outputDir: outputDirectory,
  globalTeardown: './tests/e2e/global-teardown.js',
  workers: process.env.CI ? 2 : 1,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [{
    name: 'chromium',
    use: { ...devices['Desktop Chrome'] }
  }, {
    name: 'mobile-chromium',
    testMatch: ['**/critter-feedback.spec.js', '**/learning-directory.spec.js', '**/maths-model-layout.spec.js', '**/accessibility.spec.js', '**/achievement-badges.spec.js', '**/balance-scales.spec.js', '**/cosmetic-shop.spec.js', '**/daily-challenges.spec.js', '**/ecosystem-sandbox.spec.js', '**/fraction-pizza.spec.js', '**/food-chains.spec.js', '**/learning-quests.spec.js', '**/number-builder-edit.spec.js', '**/missing-number.spec.js', '**/recommendations.spec.js', '**/shopkeeper.spec.js', '**/solar-system.spec.js', '**/spelling-safari.spec.js', '**/word-builder.spec.js', '**/plant-life-cycle.spec.js', '**/virtual-lab.spec.js', '**/thermal-chamber.spec.js', '**/geography-world.spec.js', '**/geography-country-activities.spec.js', '**/history-timeline.spec.js', '**/history-artifact-detective.spec.js', '**/brain-power.spec.js', '**/plan-party.spec.js', '**/mascot-companion.spec.js', '**/keyboard-hub-journey.spec.js', '**/product-pair.spec.js', '**/telling-time.spec.js', '**/parent-dashboard.spec.js'],
    use: { ...devices['Pixel 7'] }
  }],
  webServer: {
    command: 'node server.js',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30000,
    env: { PORT: String(port), DATA_DIR: dataDirectory }
  }
});
