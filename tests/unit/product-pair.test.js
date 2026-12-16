const assert = require('node:assert/strict');
const test = require('node:test');
const { createBrowserContext, loadBrowserScripts } = require('../helpers/load-browser-scripts');

test('product pairs can be revised, retried, and advanced after a correct answer', () => {
  const focused = [];
  const elements = {};
  for (const id of ['app-main', 'tt-target', 'tt-cards', 'tt-score', 'tt-feedback', 'tt-retry', 'tt-next', 'tt-card-0', 'tt-card-1', 'tt-card-2', 'tt-card-3']) {
    const classes = new Set();
    elements[id] = { textContent: '', innerHTML: '', hidden: false, disabled: false, attributes: {},
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
      setAttribute(name, value) { this.attributes[name] = value; },
      focus() { focused.push(id); }
    };
  }
  const numbers = [2, 3, 4, 5, 6, 7, 8, 9];
  const context = createBrowserContext({ App: class App {},
    document: { getElementById: id => elements[id] || null },
    QuestionGenerator: { randomInt: () => numbers.shift(), shuffle: values => values }
  });
  loadBrowserScripts(context, 'public/js/timetables/timetables.js');
  const app = new context.App();
  app.startTimetableArcade();
  app.ttPick(0, 2);
  assert.equal(elements['tt-card-0'].attributes['aria-pressed'], 'true');
  app.ttPick(0, 2);
  assert.equal(elements['tt-card-0'].attributes['aria-pressed'], 'false');
  app.ttPick(0, 2);
  app.ttPick(2, 4);
  assert.match(elements['tt-feedback'].textContent, /2 × 4 = 8/);
  assert.equal(elements['tt-target'].textContent, 'Target Product: 6');
  assert.equal(focused.at(-1), 'tt-retry');
  app.ttPick(1, 3);
  app.ttAdvanceRound();
  assert.equal(elements['tt-target'].textContent, 'Target Product: 6');
  assert.equal(app.ttScore, 0);
  app.ttRetryRound();
  assert.equal(focused.at(-1), 'tt-card-0');
  app.ttPick(0, 2);
  app.ttPick(1, 3);
  assert.match(elements['tt-feedback'].textContent, /2 × 3 = 6/);
  assert.equal(app.ttScore, 15);
  assert.equal(focused.at(-1), 'tt-next');
  app.ttAdvanceRound();
  assert.equal(elements['tt-target'].textContent, 'Target Product: 42');
  assert.equal(focused.at(-1), 'tt-card-0');
});
