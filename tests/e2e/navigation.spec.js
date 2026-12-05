const { expect, test } = require('@playwright/test');
const { chooseQuestionAnswer, openLearningCentre, openParentDashboard, setupApp } = require('./support');

test.beforeEach(async ({ page }) => {
  await setupApp(page);
});

test('home starts with program choices and keeps mastery stats accessible', async ({ page }) => {
  await expect(page.locator('.home-brand-heading h1')).toHaveClass(/sr-only/);
  const homeLogo = page.locator('.home-brand-logo');
  await expect(homeLogo).toBeVisible();
  await expect(homeLogo).toHaveAttribute('src', 'assets/raven-llama-home-logo.png');
  await expect(page.locator('.home-learning-art')).toHaveAttribute('src', 'assets/Raven%26Llama_Learning%20Centre.jpg');
  await expect(page.locator('.home-games-art')).toHaveAttribute('src', 'assets/Raven%26Llama_Gaming%20Hub.jpg');
  await expect(page.locator('.home-studio-art')).toHaveAttribute('src', 'assets/Raven%26Llama_Creative%20Hub.jpg');
  const logoCornerAlpha = await homeLogo.evaluate(async image => {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, 1, 1).data[3];
  });
  expect(logoCornerAlpha).toBe(0);
  await expect(page.locator('#app-main[data-page="home"] .home-section-heading')).toBeVisible();
  await expect(page.locator('#app-main[data-page="home"] .home-hero')).toHaveCount(0);
  await expect(page.getByText('Achievements Archive', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Mastery Stats/ })).toBeVisible();
});

test('links show a pointer cursor when hovered', async ({ page }) => {
  const learningLink = page.getByRole('link', { name: /Open Learning Academy/ });
  await learningLink.hover();
  await expect(learningLink).toHaveCSS('cursor', 'pointer');
});

test('Learning Centre subjects provide clear, consistent navigation', async ({ page }) => {
  await page.goto('/learning-centre');
  const cards = page.locator('#learning-modules-grid > .learning-subject-card');
  await expect(cards).toHaveCount(7);
  for (const card of await cards.all()) {
    await expect(card.locator('.learning-subject-heading h3')).toBeVisible();
    await expect(card.locator('.learning-subject-description')).toBeVisible();
    await expect(card.locator('.learning-subject-programs')).toHaveCount(1);
  }
  await expect(page.locator('[data-subject="spelling-words"]')).toContainText('Word Builder');
  await expect(page.locator('[data-subject="maths-world"] [data-action]')).toHaveCount(3);
  await expect(page.locator('[data-subject="life-skills"] [data-action]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Explore Spelling & Words' }).click();
  await expect(page.getByRole('button', { name: 'Play Word Builder on easy' })).toBeVisible();
});
test('header brand mark follows the active hub', async ({ page }) => {
  const logo = page.locator('#header-brand-logo');
  await expect(logo).toHaveAttribute('src', 'assets/raven-llama-home-logo.png');

  await page.goto('/learning-centre');
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect(page.locator('#app-main[data-page="learning-centre"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('learning-centre');
  await page.goto('/learning');
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect(page.locator('#app-main[data-page="learning-centre"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('learning-centre');
  await page.goto('/');

  await page.locator('#nav-btn-learning').click();
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect(page.locator('#app-main[data-page="learning-centre"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('learning-centre');
  await expect(page.locator('#header-stars-pill')).toBeVisible();
  await expect(page.locator('#header-sound-btn')).toBeVisible();
  await expect(page.locator('header [data-action="account-open"]')).toBeVisible();
  await expect(page.locator('#account-status-banner')).toContainText('Guest mode: progress will not be saved');
  await expect(page.locator('.site-footer')).toBeVisible();
  await expect(logo).toHaveAttribute('src', 'assets/Raven%26Llama_Learning%20Centre.jpg');
  await expect(logo).toHaveClass(/is-hub-mark/);
  await page.locator('[data-action="science-lab"]').first().click();
  await expect(logo).toHaveAttribute('src', 'assets/Raven%26Llama_Learning%20Centre.jpg');

  await page.locator('#nav-btn-games').click();
  await expect(logo).toHaveAttribute('src', 'assets/Raven%26Llama_Gaming%20Hub.jpg');

  await page.goto('/timetables');
  await expect(logo).toHaveAttribute('src', 'assets/Raven%26Llama_Learning%20Centre.jpg');

  await page.locator('#nav-btn-home').click();
  await expect(logo).toHaveAttribute('src', 'assets/raven-llama-home-logo.png');
});

test('browser back and forward restore routed views', async ({ page }) => {
  await page.locator('#nav-btn-learning').click();
  await expect(page).toHaveURL(/\/learning-centre$/);

  await page.locator('[data-action="dojo"]').first().click();
  await expect(page).toHaveURL(/\/dojo$/);

  await page.locator('#nav-btn-games').click();
  await expect(page).toHaveURL(/\/games$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/dojo$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('dojo');

  await page.goBack();
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('learning-centre');

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('home');

  await page.goForward();
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('learning-centre');

  await page.goForward();
  await expect(page).toHaveURL(/\/dojo$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('dojo');

  await page.goForward();
  await expect(page).toHaveURL(/\/games$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('games');

  await page.getByRole('button', { name: /Play Critter Catch/ }).click();
  await expect(page).toHaveURL(/\/critter-catch$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('critter-catch');

  await page.goBack();
  await expect(page).toHaveURL(/\/games$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('games');

  await page.goForward();
  await expect(page).toHaveURL(/\/critter-catch$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('critter-catch');

  await page.locator('#nav-btn-home').click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('home');

  await page.goBack();
  await expect(page).toHaveURL(/\/critter-catch$/);
  await expect.poll(() => page.evaluate(() => window.app.currentView)).toBe('critter-catch');
});

test('new routed pages start at the top after navigation', async ({ page }) => {
  await page.goto('/learning-centre');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.evaluate(() => document.querySelector('[data-action="science-lab"]').click());
  await expect(page).toHaveURL(/\/learning-centre\/science$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('hub introductions align their copy to the left', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openLearningCentre(page);
  const learningIntro = page.locator('.learning-intro');
  await expect(learningIntro).toHaveCSS('text-align', 'left');
  await expect(learningIntro).toHaveCSS('background-image', 'none');
  await expect(learningIntro).toHaveCSS('border-width', '0px');

  await page.locator('[data-action="science-lab"]').first().click();
  const scienceIntro = page.locator('.module-intro');
  await expect(scienceIntro).toHaveCSS('align-items', /^(?:flex|flow)-start$/);
  await expect(scienceIntro).toHaveCSS('background-image', 'none');
  await expect(scienceIntro).toHaveCSS('border-width', '0px');
  await expect(page.locator('.module-banner-aside')).toHaveCSS('text-align', 'left');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.module-intro')).toHaveCSS('flex-direction', 'column');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.locator('[data-action="learning-centre"]').first().click();
  await page.locator('[data-action="dojo"]').first().click();
  const dojoIntro = page.locator('.module-intro');
  await expect(dojoIntro).toHaveCSS('align-items', /^(?:flex|flow)-start$/);
  await expect(dojoIntro).toHaveCSS('background-image', 'none');
  await expect(dojoIntro).toHaveCSS('border-width', '0px');

  await page.locator('[data-action="learning-centre"]').first().click();
  await page.locator('[data-action="spelling-home"]').click();
  const spellingIntro = page.locator('.module-intro');
  await expect(spellingIntro).toHaveCSS('align-items', /^(?:flex|flow)-start$/);
  await expect(spellingIntro).toHaveCSS('background-image', 'none');
  await expect(spellingIntro).toHaveCSS('border-width', '0px');

  await page.goto('/timetables');
  const timetablesIntro = page.locator('.module-intro');
  await expect(timetablesIntro).toHaveCSS('align-items', /^(?:flex|flow)-start$/);
  await expect(timetablesIntro).toHaveCSS('background-image', 'none');
  await expect(timetablesIntro).toHaveCSS('border-width', '0px');
  await page.locator('#nav-btn-games').click();
  const gamesIntro = page.locator('.games-hub-hero');
  await expect(gamesIntro).toHaveCSS('align-items', /^(?:flex|flow)-start$/);
  await expect(gamesIntro).toHaveCSS('background-image', 'none');
  await expect(gamesIntro).toHaveCSS('border-width', '0px');
});

test('home puts hub navigation before learning recommendations and leaderboard', async ({ page }) => {
  await page.goto('/?leaderboardPreview=1');
  const order = await page.locator('#app-main').evaluate(main => {
    const hub = main.querySelector('.home-hub-card');
    const leaderboard = main.querySelector('.home-leaderboard');
    return Boolean(hub.compareDocumentPosition(leaderboard) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
});
test('home hub cards align and the guest banner follows the active theme', async ({ page }) => {
  await page.goto('/?leaderboardPreview=1');
  const cards = await page.locator('#app-main[data-page="home"] .home-hub-card').evaluateAll(elements =>
    elements.map(element => {
      const { width, height } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { width, height, borderRadius: style.borderRadius, backgroundImage: style.backgroundImage };
    })
  );
  expect(cards).toHaveLength(3);
  expect(Math.abs(cards[0].width - cards[1].width)).toBeLessThanOrEqual(1);
  expect(Math.abs(cards[0].height - cards[1].height)).toBeLessThanOrEqual(1);
  expect(cards[0].borderRadius).toBe('24px');
  expect(cards[1].borderRadius).toBe('24px');
  cards.forEach(card => expect(card.backgroundImage).toContain('linear-gradient'));
  const leaderboard = page.locator('#app-main .home-leaderboard');
  await expect(leaderboard.locator('h3')).toHaveText('Leaderboard');
  await expect(leaderboard.locator('.leaderboard-trophy')).toHaveAttribute('aria-hidden', 'true');
  await page.evaluate(() => window.ProfileManager.applyTheme('light'));
  await expect(leaderboard).toHaveCSS('background-color', 'rgb(232, 239, 255)');
  await expect(leaderboard).toHaveCSS('border-radius', '16px');
  await expect(leaderboard).toHaveCSS('border-width', '1px');
  await expect(leaderboard.locator('li').first()).toHaveClass(/leaderboard__top-score/);
  await expect(leaderboard.locator('li').first()).toHaveCSS('border-radius', '9.6px');

  const statusBanner = page.locator('#account-status-banner');
  const wordmarkAmp = page.locator('#app-main .brand-wordmark__amp').first();
  await expect(statusBanner).toBeVisible();
  await page.evaluate(() => window.ProfileManager.applyTheme('light'));
  await expect(statusBanner).toHaveCSS('background-color', 'rgb(231, 243, 233)');
  await expect(wordmarkAmp).toHaveCSS('color', 'rgb(183, 121, 0)');
  await page.evaluate(() => window.ProfileManager.applyTheme('dark'));
  await expect(statusBanner).toHaveCSS('background-color', 'rgb(25, 53, 40)');
  await expect(wordmarkAmp).toHaveCSS('color', 'rgb(250, 204, 21)');
  await expect(leaderboard).toHaveCSS('background-color', 'rgb(41, 61, 98)');

  for (const [width, direction] of [[900, 'column'], [901, 'row']]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('#app-main .home-section-heading')).toHaveCSS('flex-direction', direction);
  }
});

test('homepage leaderboard preview centers its heading and shows sample scores', async ({ page }) => {
  await page.goto('/?leaderboardPreview=1');
  const leaderboard = page.locator('.home-leaderboard');
  await expect(leaderboard.locator('h3')).toHaveText('Leaderboard');
  await expect(leaderboard.locator('h3')).toHaveCSS('text-align', 'center');
  await expect(leaderboard.locator('li')).toHaveCount(4);
  await expect(leaderboard.locator('li').first()).toHaveClass(/leaderboard__top-score/);
  await expect(leaderboard.locator('li').first()).toHaveCSS('text-align', 'center');
  await expect(leaderboard.locator('li').first()).toHaveCSS('flex-direction', 'row');
  await expect(leaderboard.locator('li').first()).toHaveCSS('border-bottom-width', '1px');
  const scoreRows = await leaderboard.locator('li').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().y));
  expect(new Set(scoreRows).size).toBe(4);
  const rowAlignment = await leaderboard.locator('li').evaluateAll(rows => rows.map(row => {
    const rowBounds = row.getBoundingClientRect();
    const nameBounds = row.querySelector('span').getBoundingClientRect();
    const scoreBounds = row.querySelector('strong').getBoundingClientRect();
    return {
      centerOffset: Math.abs((nameBounds.left + scoreBounds.right) / 2 - (rowBounds.left + rowBounds.right) / 2),
      gap: scoreBounds.left - nameBounds.right
    };
  }));
  rowAlignment.forEach(({ centerOffset, gap }) => {
    expect(centerOffset).toBeLessThanOrEqual(1);
    expect(gap).toBeGreaterThanOrEqual(24);
  });
  await expect(leaderboard).toContainText('LlamaLegend');
  await expect(leaderboard).toContainText('1,480 points');
});

test('module brand kickers keep their descriptors visually separated on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLearningCentre(page);
  await page.locator('[data-action="science-lab"]').first().click();

  const getDescriptorGap = selector => page.locator(selector).evaluate(element => {
    const [brand, descriptor] = element.children;
    return descriptor.getBoundingClientRect().left - brand.getBoundingClientRect().right;
  });
  expect(await getDescriptorGap('.science-lab-badge')).toBeGreaterThanOrEqual(4);

  await page.locator('[data-action="learning-centre"]').first().click();
  await page.locator('[data-action="dojo"]').first().click();
  expect(await getDescriptorGap('#app-main .module-eyebrow')).toBeGreaterThanOrEqual(4);
});

test('active module badge never sits beneath the navigation', async ({ page }) => {
  await page.setViewportSize({ width: 761, height: 900 });
  await openLearningCentre(page);
  await page.locator('[data-action="science-lab"]').first().click();

  for (const width of [761, 820, 900, 901, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const overlaps = await page.evaluate(() => {
      const badge = document.querySelector('.site-brand__badge').getBoundingClientRect();
      const nav = document.querySelector('.site-nav').getBoundingClientRect();
      return badge.width > 0 && badge.right > nav.left && badge.left < nav.right
        && badge.bottom > nav.top && badge.top < nav.bottom;
    });
    expect(overlaps, `Learning badge overlaps navigation at ${width}px`).toBe(false);
  }
});

test('Games Hub lets players choose Critter Catch and play a round', async ({ page }) => {
  await page.locator('#nav-btn-games').click();
  await expect(page.getByRole('heading', { name: 'Games Hub', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Critter Catch' })).toHaveCount(0);

  await page.getByRole('button', { name: /Play Critter Catch/ }).click();
  await expect(page.locator('#critter-catch-title')).toBeVisible();

  await page.clock.pauseAt(new Date());
  await page.getByRole('button', { name: 'Play 30-second round' }).click();
  const score = page.locator('#critter-catch-score');
  await page.locator('#critter-catch-board button[aria-label="Empty burrow"]').first().click();
  await expect(page.locator('#critter-catch-board button.critter-catch-feedback-miss')).toHaveCount(1);
  for (let catchCount = 0; catchCount < 5; catchCount++) {
    const critter = page.locator('#critter-catch-board button[aria-label^="Catch the"]');
    await expect(critter).toBeVisible();
    await critter.click();
    if (catchCount === 0) {
      await expect(page.locator('#critter-catch-board button.critter-catch-feedback-catch')).toHaveCount(1);
    }
    if (catchCount < 4) await page.clock.runFor(850);
  }
  await expect(score).toHaveText('75');
  await expect(page.locator('#critter-catch-status')).toHaveText('Five in a row! Bonus points!');
  await expect(page.locator('#critter-catch-bonus')).toBeVisible();
  await expect(score).toHaveClass(/score-celebrate/);

  await page.getByRole('button', { name: 'Back to Games Hub' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Play Critter Catch/ })).toBeVisible();

  await page.getByRole('button', { name: 'Back to Raven & Llama Home' }).click();
  await expect(page.getByRole('heading', { name: 'Programs & Spaces', exact: true })).toBeVisible();
});

test('home counts, module navigation, and exam failure, retry, and pass gates work', async ({ page }) => {
  test.setTimeout(60000);

  const curriculum = await page.evaluate(() => ({
    belts: window.BELTS_DATA.length,
    skills: window.BELTS_DATA.reduce((total, belt) => total + belt.skills.length, 0)
  }));
  await expect(page.getByText(`${curriculum.belts} Belt Levels • ${curriculum.skills} Skills`, { exact: true })).toBeVisible();

  await openLearningCentre(page);
  await page.getByRole('link', { name: 'Open Maths Masters Dojo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Maths Masters Ninja Dojo', exact: true })).toBeVisible();
  await page.getByRole('heading', { name: 'White Belt', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Belt Examination Hall' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Show Me What You Know' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Complete Stage 1 to Unlock/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /View Missing Prerequisites/ })).toBeVisible();

  await page.getByRole('button', { name: /Take Stage 1 Exam/ }).click();
  await expect(page.getByRole('heading', { name: 'White Belt Stage 1: Show Me What You Know' })).toBeVisible();
  await expect(page.getByText('Question 1 of 10', { exact: true })).toBeVisible();

  for (let question = 1; question <= 3; question++) {
    await chooseQuestionAnswer(page, false);
    await expect(page.locator('#feedback-banner')).toContainText('The correct answer was:');
    if (question < 3) {
      await expect(page.getByText(`Question ${question + 1} of 10`, { exact: true })).toBeVisible({ timeout: 5000 });
    }
  }

  await expect(page.getByRole('heading', { name: 'Test Incomplete' })).toBeVisible({ timeout: 5000 });
  await page.getByRole('button', { name: /Retry Test/ }).click();
  await expect(page.getByText('Question 1 of 10', { exact: true })).toBeVisible();

  for (let question = 1; question <= 10; question++) {
    await chooseQuestionAnswer(page, question > 2);
    if (question < 10) {
      await expect(page.getByText(`Question ${question + 1} of 10`, { exact: true })).toBeVisible({ timeout: 5000 });
    }
  }

  await expect(page.getByRole('heading', { name: 'Stage 1 Test Passed!' })).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#game-arena')).toContainText('8/10');
  await expect(page.locator('#game-arena')).toContainText('on Show Me What You Know!');
  await page.getByRole('button', { name: /Return to Dojo/ }).click();
  await expect(page.getByRole('button', { name: /Take Stage 2 Quiz/ })).toBeEnabled();
});

test('parent progress report and trophy room render their full states', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openParentDashboard(page);
  await expect(page.getByRole('dialog', { name: 'Parent Dashboard' })).toBeVisible();
  const skillCount = await page.evaluate(() => window.BELTS_DATA.reduce((total, belt) => total + belt.skills.length, 0));
  await expect(page.locator('#parent-stats-tbody tr')).toHaveCount(skillCount);
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('No completed Learning Centre activities yet.');
  await expect(page.locator('#parent-analytics-subjects')).toContainText('No completed activity history in this date range.');
  await expect(page.locator('#parent-analytics-trends')).toContainText('No daily trend data is available for this date range.');
  await page.locator('#parent-analytics-range').selectOption('90');
  await expect(page.locator('#parent-analytics-range')).toHaveValue('90');
  const reportLayout = await page.locator('.parent-report-table-wrap').evaluate(element => ({
    overflowX: getComputedStyle(element).overflowX,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth
  }));
  expect(reportLayout.overflowX).toBe('auto');
  expect(reportLayout.scrollWidth).toBeGreaterThan(reportLayout.clientWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  await page.locator('#nav-btn-learning').click();
  await page.getByRole('button', { name: /Trophy Room/ }).click();
  await expect(page.getByRole('heading', { name: "Guest's Trophy Hall" })).toBeVisible();
  await expect(page.getByText('No Grand Master certificates earned yet.')).toBeVisible();
});

test('Learning Centre groups its existing programs under the right subjects', async ({ page }) => {
  await openLearningCentre(page);

  const subject = id => page.locator(`#learning-modules-grid [data-subject="${id}"]`);
  await expect(page.locator('#learning-modules-grid > .learning-subject-card')).toHaveCount(7);

  const expectedSubjects = {
    'maths-world': 'Maths World',
    'science-lab': 'Science Lab',
    'spelling-words': 'Spelling & Words',
    'geography-world': 'Geography & The World',
    'history-discovery': 'History & Discovery',
    'brain-power': 'Brain Power',
    'life-skills': 'Life Skills'
  };
  for (const [subjectId, name] of Object.entries(expectedSubjects)) {
    await expect(subject(subjectId).locator('.learning-subject-title')).toHaveText(name);
  }

  const expectedPrograms = {
    'maths-world': ['dojo', 'times-tables'],
    'science-lab': ['science-lab'],
    'spelling-words': ['spelling-home'],
    'life-skills': ['telling-time', 'money-home']
  };
  for (const [subjectId, actions] of Object.entries(expectedPrograms)) {
    for (const action of actions) {
      const program = subject(subjectId).locator(`[data-action="${action}"]`);
      await expect(program).toHaveCount(1);
      await expect(program).toBeVisible();
    }
  }

  await expect(subject('history-discovery').getByRole('button', {
    name: 'Explore History & Discovery',
    exact: true
  })).toBeVisible();
  await expect(subject('brain-power').getByRole('button', {
    name: 'Explore Brain Power',
    exact: true
  })).toBeVisible();
  await expect(subject('life-skills').getByRole('button', {
    name: 'Plan a Party',
    exact: true
  })).toBeVisible();
  await expect(subject('geography-world').getByRole('button', {
    name: 'Explore Geography & The World',
    exact: true
  })).toBeVisible();
});

test('Maths World route filters topics and completes Number Builder with retry and progress', async ({ page }) => {
  await openLearningCentre(page);
  await page.getByRole('button', { name: 'Explore Maths World' }).click();
  await expect(page).toHaveURL(/\/learning-centre\/maths$/);

  await page.goto('/learning-centre/maths');
  await expect(page).toHaveURL(/\/learning-centre\/maths$/);
  await expect(page.getByRole('heading', { name: 'Numbers, patterns, and problem-solving' })).toBeVisible();

  const fractions = page.locator('[data-action="maths-topic"][data-topic="fractions"]');
  await fractions.click();
  await expect(fractions).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Fraction Pizza', exact: true })).toBeVisible();
  await expect(page.locator('[data-action="fraction-pizza-start"]')).toHaveCount(3);

  const money = page.locator('[data-action="maths-topic"][data-topic="money"]');
  await money.click();
  await expect(money).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Explore Money Masters' })).toBeVisible();

  const number = page.locator('[data-action="maths-topic"][data-topic="number"]');
  await number.click();
  await page.locator('[data-action="number-builder-start"][data-difficulty="easy"]').click();
  await expect(page.getByRole('heading', { name: 'Number Builder', exact: true })).toBeVisible();

  for (let round = 0; round < 5; round++) {
    const correctOrder = await page.evaluate(() => {
      const game = window.app.numberBuilderGame;
      return game.questions[game.index].correctOrder;
    });

    if (round === 0) {
      for (const value of [...correctOrder].reverse()) {
        await page.locator(`[data-action="number-builder-pick"][data-value="${value}"]`).click();
      }
      await page.getByRole('button', { name: 'Check order' }).click();
      await expect(page.locator('#number-builder-feedback')).toHaveClass(/is-incorrect/);
      await page.getByRole('button', { name: 'Try again' }).click();
    }

    for (const value of correctOrder) {
      const tile = page.locator(`[data-action="number-builder-pick"][data-value="${value}"]`);
      if (round === 0 && value === correctOrder[0]) {
        await tile.focus();
        await tile.press('Enter');
        await expect.poll(() => page.evaluate(() => document.activeElement.dataset.action))
          .toBe('number-builder-pick');
      } else {
        await tile.click();
      }
    }
    await page.getByRole('button', { name: 'Check order' }).click();
    await expect(page.locator('#number-builder-feedback')).toHaveClass(/is-correct/);
    await page.getByRole('button', { name: round === 4 ? 'Finish activity' : 'Next sequence →' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Number Builder complete!' })).toBeVisible();
  await expect(page.locator('#number-builder-arena')).toContainText('5 of 5 sequences correctly');
  await page.getByRole('button', { name: 'Maths World topics' }).click();
  await page.getByRole('button', { name: 'Back to Learning Centre' }).click();
  await expect(page).toHaveURL(/\/learning-centre$/);
  await openParentDashboard(page);
  await expect(page.getByRole('dialog', { name: 'Parent Dashboard' })).toBeVisible();
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('Number Builder');
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('5 / 5 questions');
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('5 / 5 (100%)');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/learning-centre\/maths$/);
});

test('Learning Centre uses colorful, rounded subject cards', async ({ page }) => {
  await openLearningCentre(page);

  const getCardStyles = () => page.locator('#learning-modules-grid > *').evaluateAll(elements =>
    elements.map(element => ({
      borderRadius: getComputedStyle(element).borderRadius,
      backgroundImage: getComputedStyle(element).backgroundImage
    }))
  );
  const expectColorfulRoundedCards = async () => {
    const cards = await getCardStyles();
    expect(cards).toHaveLength(7);
    cards.forEach(card => {
      expect(card.borderRadius).toBe('24px');
      expect(card.backgroundImage).toContain('linear-gradient');
    });
    expect(new Set(cards.map(card => card.backgroundImage)).size).toBe(7);
  };

  await expectColorfulRoundedCards();
  await expect(page.locator('#app-main section[aria-label="Learning Centre Leaderboard"]'))
    .toHaveCSS('border-radius', '20px');
  await page.evaluate(() => window.ProfileManager.applyTheme('light'));
  await expectColorfulRoundedCards();
});

test('learning heading is unframed and its primary actions share a row beneath it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLearningCentre(page);
  const progressAction = page.locator('.learning-intro__actions [data-action="parent-report"]');
  await expect(progressAction).toContainText('Progress');
  await expect(progressAction).not.toContainText('Stats');

  const intro = page.locator('.learning-intro');
  await expect(intro).toBeVisible();
  await expect(intro).toHaveCSS('background-image', 'none');
  await expect(intro).toHaveCSS('border-width', '0px');

  const buttons = await page.locator('.learning-intro__actions button').evaluateAll(elements =>
    elements.map(element => {
      const { x, y, width } = element.getBoundingClientRect();
      return { x, y, width };
    })
  );
  expect(buttons.length).toBeGreaterThanOrEqual(2);
  expect(Math.abs(buttons[0].y - buttons[1].y)).toBeLessThanOrEqual(1);
  expect(buttons[0].x + buttons[0].width).toBeLessThan(buttons[1].x);
});

test('Learning heading uses Unkempt throughout with a yellow ampersand', async ({ page }) => {
  await openLearningCentre(page);
  const title = page.locator('.learning-intro__title');

  for (const [theme, expectedAmpColor] of [['light', 'rgb(183, 121, 0)'], ['dark', 'rgb(250, 204, 21)']]) {
    await page.evaluate(value => window.ProfileManager.applyTheme(value), theme);
    const styles = await title.evaluate(element => ({
      fonts: [element, ...element.querySelectorAll('*')].map(part => getComputedStyle(part).fontFamily),
      ampColor: getComputedStyle(element.querySelector('.brand-wordmark__amp')).color
    }));
    styles.fonts.forEach(font => expect(font).toContain('Unkempt'));
    expect(styles.ampColor).toBe(expectedAmpColor);
  }
});

test('Telling Time teaches analogue and digital clock matching', async ({ page }) => {
  await openLearningCentre(page);
  await page.getByRole('button', { name: /Explore Telling Time/ }).click();
  await expect(page.getByRole('heading', { name: 'Telling Time', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Five-Minute Clock Match/ })).toBeVisible();

  await page.getByRole('button', { name: /Five-Minute Clock Match/ }).click();
  await expect(page.getByRole('heading', { name: 'What digital time does this clock show?' })).toBeVisible();
  await expect(page.locator('svg[aria-label^="Analogue clock showing"]')).toBeVisible();
  const answer = await page.evaluate(() => window.app.timeActivity.questions[0].answer);
  await page.locator(`[data-action="time-answer"][data-answer="${answer}"]`).click();
  await expect(page.locator('#app-main [role="status"]')).toContainText('Correct!');
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByText('Question 2 of 10')).toBeVisible();

  await page.getByRole('button', { name: 'Activities' }).click();
  await page.getByRole('button', { name: /Digital to Analogue/ }).click();
  await expect(page.getByRole('heading', { name: 'Which analogue clock shows this time?' })).toBeVisible();
  await expect(page.locator('[data-action="time-answer"] svg')).toHaveCount(4);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
});

test('certificate text cannot create markup and mobile zoom remains available', async ({ page }) => {
  const certificateText = '<em data-injected>Injected markup</em>';
  await page.evaluate(value => {
    window.ProfileManager.getActiveProfile().certificates = [{
      beltName: value,
      date: value,
      score: value
    }];
    window.app.showTrophyRoom();
  }, certificateText);

  await expect(page.locator('#app-main em[data-injected]')).toHaveCount(0);
  await expect(page.locator('#app-main')).toContainText(`${certificateText} Mastery`);

  const accessibilitySettings = await page.evaluate(() => ({
    viewport: document.querySelector('meta[name="viewport"]').content,
    userSelect: getComputedStyle(document.body).userSelect
  }));
  expect(accessibilitySettings.viewport).not.toMatch(/maximum-scale|user-scalable=no/);
  expect(accessibilitySettings.userSelect).not.toBe('none');
});

test('Science Explorers returns to Science Lab and supports browser navigation', async ({ page }) => {
  await page.goto('/learning-centre/science');
  await page.getByRole('button', { name: 'Explore Science Explorers' }).click();
  await expect(page).toHaveURL(/\/learning-centre\/science\/explorers$/);
  await page.getByRole('button', { name: 'Back to Science Lab' }).click();
  await expect(page).toHaveURL(/\/learning-centre\/science$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Science Explorers' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Science Explorers' })).toBeVisible();
});
