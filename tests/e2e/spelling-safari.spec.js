const { expect, test } = require('@playwright/test');
const { openLearningCentre, openParentDashboard, registerAccount, setupApp } = require('./support');

test('Spelling & Words is a direct, refresh-safe hub for the existing Safari adventures', async ({ page }) => {
  await page.goto('/learning-centre/spelling');
  await expect(page.getByRole('heading', { name: 'Spelling & Words', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose your adventure' })).toBeVisible();
  await expect(page.locator('[data-action="spelling-start"]')).toHaveCount(15);
  const sprint = page.getByRole('group', { name: 'Spelling Sprint difficulty' });
  await expect(sprint.getByRole('button', { name: 'Play Spelling Sprint on easy' })).toBeVisible();
  await expect(sprint.getByRole('button', { name: 'Play Spelling Sprint on medium' })).toBeVisible();
  await expect(sprint.getByRole('button', { name: 'Play Spelling Sprint on hard' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Spelling & Words', exact: true })).toBeVisible();
  await page.goto('/spelling');
  await expect(page.getByRole('heading', { name: 'Spelling & Words', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/learning-centre\/spelling$/);
  await page.getByRole('button', { name: /Back to .* Learning Centre/ }).click();
  await expect(page).toHaveURL(/\/learning-centre$/);
  await expect(page.getByRole('heading', { name: 'Explore by subject' })).toBeVisible();
});

test('Spelling Safari pronunciation can be replayed without exposing the answer in prompt labels', async ({ page }) => {
  await page.addInitScript(() => {
    const calls = { spoken: [], cancelled: 0 };
    window.__spellingSpeechCalls = calls;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) {
          this.text = text;
        }
      }
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'Australian English', lang: 'en-AU' }],
        addEventListener() {},
        removeEventListener() {},
        cancel() {
          calls.cancelled++;
        },
        speak(utterance) {
          calls.spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate });
        }
      }
    });
  });

  await page.goto('/learning-centre');
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="medium"]').click();
  const answer = await page.evaluate(() => window.app.spellingSafariGame.questions[0].answer);
  const prompt = await page.locator('.play-prompt').textContent();
  expect(prompt.toLowerCase()).not.toContain(answer.toLowerCase());
  await expect(page.getByRole('button', { name: 'Hear the word' })).toHaveAttribute('aria-label', 'Hear the word pronunciation');

  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expect(page.locator('#spelling-pronunciation-status')).toHaveText('Playing word pronunciation.');
  await page.getByRole('button', { name: 'Hear the word' }).click();

  const calls = await page.evaluate(() => window.__spellingSpeechCalls);
  expect(calls.spoken).toEqual([
    { text: answer, lang: 'en-AU', rate: 0.82 },
    { text: answer, lang: 'en-AU', rate: 0.82 }
  ]);
  expect(calls.cancelled).toBeGreaterThanOrEqual(2);
  const cancelledBeforeNavigation = calls.cancelled;
  const accessibleLabels = await page.locator('#app-main [aria-label]').evaluateAll(elements =>
    elements.map(element => element.getAttribute('aria-label').toLowerCase())
  );
  expect(accessibleLabels.every(label => !label.includes(answer.toLowerCase()))).toBe(true);

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Explore by subject' })).toBeVisible();
  expect((await page.evaluate(() => window.__spellingSpeechCalls)).cancelled).toBeGreaterThan(cancelledBeforeNavigation);
});

test('mobile pronunciation uses the default voice immediately and retries after synthesis failure', async ({ page }) => {
  await page.addInitScript(() => {
    const calls = { empty: true, spoken: [], cancelled: 0, firstDefaultUtterance: null };
    window.__mobileSpellingSpeechCalls = calls;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) { this.text = text; }
      }
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => calls.empty ? [] : [{ name: 'Australian English', lang: 'en-AU' }],
        addEventListener() {},
        removeEventListener() {},
        cancel() { calls.cancelled++; },
        speak(utterance) {
          const hasSelectedVoice = Boolean(utterance.voice);
          calls.spoken.push({ text: utterance.text, voice: utterance.voice?.name || null });
          if (!hasSelectedVoice && calls.spoken.length === 1) {
            calls.firstDefaultUtterance = utterance;
          } else if (hasSelectedVoice) {
            setTimeout(() => utterance.onerror?.({ error: 'synthesis-failed' }), 0);
          } else {
            setTimeout(() => utterance.onend?.(), 0);
          }
        }
      }
    });
  });
  await page.goto('/learning-centre');
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="medium"]').click();

  await page.getByRole('button', { name: 'Hear the word' }).click();
  const initialCall = await page.evaluate(() => window.__mobileSpellingSpeechCalls.spoken[0]);
  expect(initialCall).toMatchObject({ voice: null });
  await expect(page.locator('#spelling-pronunciation-status'))
    .toHaveText('No voice is ready. Playing with your device default voice.');

  await page.evaluate(() => { window.__mobileSpellingSpeechCalls.empty = false; });
  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expect.poll(() => page.evaluate(() => window.__mobileSpellingSpeechCalls.spoken.length)).toBe(3);
  const calls = await page.evaluate(() => window.__mobileSpellingSpeechCalls.spoken);
  expect(calls[1].voice).toBe('Australian English');
  expect(calls[2].voice).toBeNull();
  await expect(page.locator('#spelling-pronunciation-status')).toHaveText('Pronunciation finished.');
});

test('parent spelling-list CRUD syncs to Spell It and typed answers stay hidden until submitted', async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    const spoken = [];
    window.__spellItSpoken = spoken;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) {
          this.text = text;
        }
      }
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'Australian English', lang: 'en-AU' }],
        addEventListener() {},
        removeEventListener() {},
        cancel() {},
        speak(utterance) {
          spoken.push(utterance.text);
        }
      }
    });
  });
  await setupApp(page);
  const account = await registerAccount(page);
  await page.goto('/learning-centre/spelling');
  await page.getByRole('button', { name: 'Start Spell It' }).click();
  await expect(page.locator('#spell-it-list-status')).toContainText('No spelling lists yet');
  await page.getByRole('button', { name: 'Manage weekly lists' }).click();
  await expect(page.getByRole('dialog', { name: 'Parent Dashboard' })).toBeVisible();
  await page.locator('#parent-access-password').fill(account.password);
  await page.getByRole('button', { name: 'Continue to Parent Dashboard' }).click();
  await expect(page.locator('#parent-dashboard-content')).toBeVisible();
  await page.locator('#parent-spelling-list-name').fill('Week One');
  await page.locator('#parent-spelling-list-words').fill('quokka');
  await page.getByRole('button', { name: 'Create list' }).click();
  await expect(page.locator('#parent-spelling-list-items')).toContainText('Week One');
  await expect(page.locator('#parent-spelling-list-items')).toContainText('Active for Spell It');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('#spell-it-list-options')).toContainText('Week One');

  await page.reload();
  await page.getByRole('button', { name: 'Start Spell It' }).click();
  await page.getByRole('button', { name: 'Practise this list' }).click();
  await expect(page.getByLabel('Your spelling')).toBeVisible();
  const prompt = await page.locator('#app-main').innerText();
  expect(prompt.toLowerCase()).not.toContain('quokka');
  const accessibleLabels = await page.locator('#app-main [aria-label]').evaluateAll(elements =>
    elements.map(element => element.getAttribute('aria-label').toLowerCase())
  );
  expect(accessibleLabels.every(label => !label.includes('quokka'))).toBe(true);

  await page.getByRole('button', { name: 'Hear the word' }).click();
  await expect(page.locator('#spell-it-pronunciation-status')).toHaveText('Playing word pronunciation.');
  expect(await page.evaluate(() => window.__spellItSpoken)).toEqual(['quokka']);
  await page.getByLabel('Your spelling').fill('wrong');
  await page.getByLabel('Your spelling').press('Enter');
  await expect(page.locator('#spell-it-feedback')).toContainText('Not quite');
  await expect(page.locator('#spell-it-feedback')).not.toContainText('quokka');
  await page.getByLabel('Your spelling').fill(' QUOKKA ');
  await page.getByLabel('Your spelling').press('Enter');
  await expect(page.locator('#spell-it-feedback')).toHaveText('Correct! Great spelling.');
  await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByRole('heading', { name: 'Spell It complete!' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.app.spellItActivityEngine.definition.skillId))
    .toBe('spelling_spell_it');

  await page.getByRole('button', { name: 'Play this list again' }).click();
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByLabel('Your spelling').fill('wrong');
    await page.getByLabel('Your spelling').press('Enter');
    await expect(page.locator('#spell-it-feedback')).not.toContainText('quokka');
  }
  await page.getByLabel('Your spelling').fill('wrong');
  await page.getByLabel('Your spelling').press('Enter');
  await expect(page.locator('#spell-it-feedback')).toContainText('The correct spelling is quokka.');
  await page.getByRole('button', { name: 'Try this word again' }).click();
  await page.getByLabel('Your spelling').fill('quokka');
  await page.getByLabel('Your spelling').press('Enter');
  await expect(page.locator('#spell-it-feedback')).toHaveText('Correct! Great spelling.');
  await page.getByRole('button', { name: 'Next word' }).click();

  await page.getByRole('button', { name: 'Choose another list' }).click();
  await page.getByRole('button', { name: 'Manage weekly lists' }).click();
  await page.locator('#parent-access-password').fill(account.password);
  await page.getByRole('button', { name: 'Continue to Parent Dashboard' }).click();
  await expect(page.locator('#parent-dashboard-content')).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('#parent-spelling-list-name').fill('Week Two');
  await page.locator('#parent-spelling-list-words').fill('echidna');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#parent-spelling-list-items')).toContainText('Week Two');
  await page.getByRole('button', { name: 'Delete Week Two' }).click();
  await expect(page.locator('#parent-spelling-list-items')).toContainText('No weekly spelling lists yet');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('#spell-it-list-status')).toContainText('No spelling lists yet');
  await expect(page.locator('#spell-it-list-options [data-action="spell-it-start"]')).toHaveCount(0);
  await page.goto('/learning-centre');
  await openParentDashboard(page, account.password);
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('Spell It');
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('2 plays');
  await expect(page.locator('#parent-activity-stats-tbody')).toContainText('2 / 2 (100%)');
});

async function answerCurrentQuestion(page) {
  const question = await page.evaluate(() => {
    const game = window.app.spellingSafariGame;
    return game.questions[game.index];
  });

  if (question.type === 'scramble') {
    const tileIndexes = [];
    const usedIndexes = new Set();
    for (const letter of question.answer) {
      const tileIndex = question.scramble.findIndex((tile, index) => tile === letter && !usedIndexes.has(index));
      usedIndexes.add(tileIndex);
      tileIndexes.push(tileIndex);
    }
    for (const tileIndex of tileIndexes) await page.locator(`#safari-letter-${tileIndex}`).click();
    await page.getByRole('button', { name: 'Check word', exact: true }).click();
  } else if (question.type === 'phonics') {
    await page.locator(`[data-action="spelling-answer"][data-answer="${encodeURIComponent(question.answer)}"]`).click();
    await page.getByRole('button', { name: 'Check word' }).click();
  } else {
    await page.getByRole('button', { name: question.answer, exact: true }).click();
  }
}

test('Spelling Safari offers and completes all five word-game adventures', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await setupApp(page);
  await openLearningCentre(page);
  await expect(page.getByRole('heading', { name: 'Explore by subject' })).toBeVisible();
  await expect(page.locator('#learning-modules-grid > .learning-subject-card')).toHaveCount(7);
  await expect(page.locator('#learning-modules-grid [data-subject="spelling-words"] button[data-action="spelling-home"]')).toBeVisible();
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await expect(page.getByRole('heading', { name: 'Choose your adventure' })).toBeVisible();

  for (const activity of ['Spelling Sprint', 'Phonics Trail', 'Word Explorer', 'Jungle Jumble', 'Rhyme Ranger']) {
    const activityId = {
      'Spelling Sprint': 'spelling-sprint',
      'Phonics Trail': 'phonics-trail',
      'Word Explorer': 'word-explorer',
      'Jungle Jumble': 'jungle-jumble',
      'Rhyme Ranger': 'rhyme-ranger'
    }[activity];
    if (activity === 'Jungle Jumble') {
      const card = page.locator('[data-activity-id="jungle-jumble"][data-difficulty="medium"]');
      await expect(card).toHaveText('Medium');
      await card.click();
      await expect(page.getByText('medium difficulty')).toBeVisible();
    } else {
      await page.locator(`[data-activity-id="${activityId}"][data-difficulty="medium"]`).click();
    }
    await expect(page.getByRole('heading', { name: new RegExp(activity) })).toBeVisible();

    for (let round = 1; round <= 6; round++) {
      if (activity === 'Jungle Jumble' && round === 1) {
        const question = await page.evaluate(() => {
          const game = window.app.spellingSafariGame;
          return game.questions[game.index];
        });
        for (let index = 0; index < question.scramble.length; index++) {
          await page.locator(`#safari-letter-${index}`).click();
        }
        await page.getByRole('button', { name: 'Check word', exact: true }).click();
        await expect(page.locator('#safari-feedback')).toContainText('Not quite! Keep exploring!');
        await expect(page.locator('#safari-feedback')).not.toContainText(question.answer);
        await page.getByRole('button', { name: 'Try again' }).click();
      }

      await answerCurrentQuestion(page);
      await expect(page.locator('#safari-feedback')).toContainText('Great work!');
      await page.getByRole('button', { name: 'Next word' }).click();
      if (round < 6) {
        await expect(page.getByText(`Round ${round + 1} of 6`)).toBeVisible();
      }
    }

    await expect(page.getByRole('heading', { name: 'Safari Complete!' })).toBeVisible();
    await expect(page.locator('#safari-arena')).toContainText('6 / 6');
    if (activity === 'Jungle Jumble') {
      await page.getByRole('button', { name: 'Play again' }).click();
      await expect(page.getByText('medium difficulty')).toBeVisible();
      await page.getByRole('button', { name: 'Exit' }).click();
    } else {
      await page.getByRole('button', { name: 'Choose another adventure' }).click();
    }
  }
});

test('Rhyme Ranger speaks the clue word and keeps the matching word hidden until selection', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken = [];
    window.__rhymeSpeechCalls = spoken;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) { this.text = text; }
      }
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'Australian English', lang: 'en-AU' }],
        cancel() {},
        speak(utterance) { spoken.push(utterance.text); }
      }
    });
  });
  await page.goto('/learning-centre/spelling');
  await page.locator('[data-activity-id="rhyme-ranger"][data-difficulty="medium"]').click();

  const question = await page.evaluate(() => window.app.spellingSafariGame.questions[0]);
  await expect(page.getByText(`Which word rhymes with ${question.soundWord}?`)).toBeVisible();
  expect(question.answer).not.toBe(question.soundWord);
  expect(await page.locator('.play-prompt').innerText()).not.toContain(question.answer);
  await page.getByRole('button', { name: 'Hear the word pronunciation' }).click();
  expect(await page.evaluate(() => window.__rhymeSpeechCalls)).toEqual([question.soundWord]);

  await page.getByRole('button', { name: question.answer, exact: true }).click();
  await expect(page.locator('#safari-feedback')).toContainText('Great work!');
  await expect(page.locator('#safari-feedback')).toContainText('share the same ending sound');
});

test('Jungle Jumble has safe empty-pool and speech-fallback states', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: undefined
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: undefined
    });
  });
  await setupApp(page);
  await openLearningCentre(page);
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await page.evaluate(() => {
    window.__createSpellingQuestions = window.SpellingSafari.createQuestions;
    window.SpellingSafari.createQuestions = () => [];
  });

  await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="easy"]').click();
  await expect(page.getByRole('alert')).toContainText('No questions are ready for this adventure');
  await page.getByRole('button', { name: 'Back to Spelling & Words' }).click();

  await page.evaluate(() => {
    window.SpellingSafari.createQuestions = window.__createSpellingQuestions;
    delete window.__createSpellingQuestions;
  });
  await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="easy"]').click();
  const answer = await page.evaluate(() => window.app.spellingSafariGame.questions[0].answer);
  await expect(page.locator('.spelling-hint')).toBeVisible();
  expect((await page.locator('#app-main').innerText()).toLowerCase()).not.toContain(answer.toLowerCase());
  await page.getByRole('button', { name: 'Hear the word pronunciation' }).click();
  await expect(page.locator('#spelling-pronunciation-status'))
    .toContainText('Speech playback is unavailable');

  await page.evaluate(value => window.app.submitSpellingSafariAnswer(` ${value.toUpperCase()} `), answer);
  await expect(page.locator('#safari-feedback')).toContainText('Great work!');
});

test('Phonics Easy uses a picture clue and Medium uses a simple text clue', async ({ page }) => {
  await setupApp(page);
  await openLearningCentre(page);
  await page.getByRole('button', { name: /Spelling & Words/ }).click();

  await page.locator('[data-activity-id="phonics-trail"][data-difficulty="easy"]').click();
  await expect(page.locator('.spelling-picture-clue[role="img"]')).toBeVisible();
  await expect(page.locator('.spelling-picture-clue')).toHaveAttribute('aria-label', /^Picture clue:/);
  await expect(page.locator('.spelling-hint')).toHaveCount(0);

  await page.getByRole('button', { name: 'Exit' }).click();
  await page.locator('[data-activity-id="phonics-trail"][data-difficulty="medium"]').click();
  await expect(page.locator('.spelling-hint')).toBeVisible();
  await expect(page.locator('.spelling-picture-clue')).toHaveCount(0);
});

test('Phonics Trail builds sounds with tap and swipe blending before checking the word', async ({ page }) => {
  await page.addInitScript(() => {
    const calls = { spoken: [] };
    window.__phonicsSpeechCalls = calls;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) { this.text = text; }
      }
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'Australian English', lang: 'en-AU' }],
        addEventListener() {},
        removeEventListener() {},
        cancel() {},
        speak(utterance) { calls.spoken.push(utterance.text); }
      }
    });
  });
  await setupApp(page);
  await openLearningCentre(page);
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await page.evaluate(() => {
    window.SpellingSafari.createQuestions = activityId => activityId === 'phonics-trail'
      ? [{ type: 'phonics', prompt: 'sh_p', answer: 'i', options: ['a', 'e', 'i', 'o'], hint: 'A boat that travels on the water.' }]
      : [];
  });
  await page.locator('[data-activity-id="phonics-trail"][data-difficulty="medium"]').click();

  await page.getByRole('button', { name: 'Hear the word pronunciation' }).click();
  await expect.poll(() => page.evaluate(() => window.__phonicsSpeechCalls.spoken.at(-1))).toBe('ship');
  await page.locator('[data-action="spelling-answer"][data-answer="i"]').click();
  await expect(page.locator('.phonics-blending-bar .phonics-grapheme-tile')).toHaveText(['sh', 'i', 'p']);

  await page.getByRole('button', { name: 'Hear the sound sh' }).click();
  await expect.poll(() => page.evaluate(() => window.__phonicsSpeechCalls.spoken.at(-1))).toBe('sh');
  await page.getByRole('button', { name: 'Blend the word' }).click();
  await expect.poll(() => page.evaluate(() => window.__phonicsSpeechCalls.spoken.at(-1))).toBe('ship');

  const centers = await page.locator('.phonics-blending-bar .phonics-grapheme-tile').evaluateAll(tiles =>
    tiles.map(tile => {
      const rect = tile.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })
  );
  await page.mouse.move(centers[0].x, centers[0].y);
  await page.mouse.down();
  for (const center of centers.slice(1)) await page.mouse.move(center.x, center.y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__phonicsSpeechCalls.spoken.at(-1))).toBe('ship');

  await page.getByRole('button', { name: 'Check word' }).click();
  await expect(page.locator('#safari-feedback')).toContainText('Great work!');
});

test('Spelling Safari does not reveal the correct answer on incorrect guesses', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await setupApp(page);
  await openLearningCentre(page);
  await page.getByRole('button', { name: /Spelling & Words/ }).click();
  await page.locator('[data-activity-id="spelling-sprint"][data-difficulty="medium"]').click();

  const question = await page.evaluate(() => {
    const game = window.app.spellingSafariGame;
    return game.questions[game.index];
  });

  const wrongAnswer = question.options.find(opt => opt.toLowerCase() !== question.answer.toLowerCase());
  await page.getByRole('button', { name: wrongAnswer, exact: true }).click();

  await expect(page.locator('#safari-feedback')).toContainText('Not quite! Keep exploring!');
  await expect(page.locator('#safari-feedback')).not.toContainText('The answer was');
  await expect(page.locator('#safari-feedback')).not.toContainText(question.answer);
});

test('Jungle Jumble can revise a letter before checking, including by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setupApp(page);
  await page.goto('/learning-centre/spelling');
  await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="easy"]').click();
  // This real-word fixture makes the first rotation accidentally spell the answer.
  await page.evaluate(() => {
    const game = window.app.spellingSafariGame;
    Object.assign(game.questions[game.index], { answer: 'alert', scramble: [...'taler'] });
    window.app.renderSpellingSafariQuestion();
  });
  const tiles = page.locator('[data-action="spelling-letter"]');
  const count = await tiles.count();
  for (let index = 0; index < count; index++) await page.locator(`#safari-letter-${index}`).click();
  await expect(page.locator('#safari-feedback')).toHaveCount(0);
  const check = page.getByRole('button', { name: 'Check word', exact: true });
  await expect(check).toBeEnabled();
  const placed = page.locator('[data-action="spelling-remove-letter"]').first();
  await placed.focus();
  await page.keyboard.press('Enter');
  await expect(check).toBeDisabled();
  await expect(page.locator('#safari-letter-0')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(check).toBeFocused();
  // Moving the first letter to the end can accidentally produce the answer.
  // If it does, rotate once more; a scramble always has at least two distinct letters.
  const isAnswer = () => page.evaluate(() => {
    const game = window.app.spellingSafariGame;
    const question = game.questions[game.index];
    const attempt = game.selectedLetters.map(index => question.scramble[index]).join('');
    return attempt.toLowerCase() === question.answer.toLowerCase();
  });
  if (await isAnswer()) {
    const removedIndex = await page.evaluate(() => window.app.spellingSafariGame.selectedLetters[0]);
    await page.locator('[data-action="spelling-remove-letter"]').first().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(`#safari-letter-${removedIndex}`)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(check).toBeFocused();
  }
  expect(await isAnswer()).toBe(false);
  await page.keyboard.press('Enter');
  await expect(page.locator('#safari-feedback')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#safari-letter-0')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test.describe('Jungle Jumble touch revision', () => {
  test.use({ hasTouch: true });
  test('learners can place and remove a letter by touch', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await setupApp(page);
    await page.goto('/learning-centre/spelling');
    await page.locator('[data-activity-id="jungle-jumble"][data-difficulty="easy"]').tap();
    await page.locator('#safari-letter-0').tap();
    await expect(page.locator('[data-action="spelling-remove-letter"]')).toHaveCount(1);
    await page.locator('[data-action="spelling-remove-letter"]').tap();
    await expect(page.locator('#safari-letter-0')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Check word', exact: true })).toBeDisabled();
  });
});
