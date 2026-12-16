const assert = require('node:assert/strict');
const test = require('node:test');
const { createBrowserContext, loadBrowserScripts } = require('../helpers/load-browser-scripts');

function loadNumberBuilder() {
  const context = createBrowserContext({ App: class App {} });
  loadBrowserScripts(context, 'public/js/mathmasters/generators.js', 'public/js/mathmasters/world.js');
  return context;
}

function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

test('Number Builder creates unique ascending and descending integer sequences within each range', () => {
  const context = loadNumberBuilder();
  const random = context.Math.random;

  for (const [difficulty, level] of Object.entries(context.NumberBuilder.levels)) {
    for (const [randomValue, direction] of [[0, 1], [0.999999, -1]]) {
      context.Math.random = () => randomValue;
      const question = toPlain(context.NumberBuilder.generateQuestion(difficulty, 0));
      const values = question.correctOrder;

      assert.equal(values.length, level.length);
      assert.equal(new Set(values).size, values.length);
      assert.ok(values.every(value => Number.isInteger(value) && value >= level.min && value <= level.max));
      assert.ok(values.slice(1).every((value, index) => (value - values[index]) * direction > 0));
      assert.deepEqual([...question.options].sort((a, b) => a - b), [...values].sort((a, b) => a - b));
      assert.equal(question.data.direction, direction === 1 ? 'ascending' : 'descending');
      assert.match(question.prompt, direction === 1 ? /smallest to largest/ : /largest to smallest/);
    }
  }

  context.Math.random = random;
});

test('Number Builder creates a fixed quiz with stable question IDs and validated limits', () => {
  const context = loadNumberBuilder();
  const questions = toPlain(context.NumberBuilder.generateQuestions('medium', 5));

  assert.equal(questions.length, 5);
  assert.deepEqual(questions.map(question => question.id), [
    'number-builder-q1',
    'number-builder-q2',
    'number-builder-q3',
    'number-builder-q4',
    'number-builder-q5'
  ]);
  assert.ok(questions.every(question => question.correctOrder.length === 5));
  assert.throws(() => context.NumberBuilder.generateQuestion('unknown', 0), /Unknown Number Builder difficulty/);
  assert.throws(() => context.NumberBuilder.generateQuestions('easy', 0), /question count must be between/);
  assert.throws(() => context.NumberBuilder.generateQuestions('easy', 21), /question count must be between/);
});

test('Number Builder removes one placed tile while retaining the others', () => {
  const context = loadNumberBuilder();
  const app = new context.App();
  app.numberBuilderGame = { questions: [{ options: [2, 4, 6, 8] }], index: 0, selected: [2, 6, 4] };
  app.numberBuilderEngine = { answered: false };
  let renders = 0;
  app.renderNumberBuilderQuestion = () => { renders++; };
  app.removeNumberBuilderTile(1);
  assert.deepEqual(app.numberBuilderGame.selected, [2, 4]);
  assert.equal(app.numberBuilderGame.focusReturnedTile, 6);
  assert.equal(renders, 1);
  app.removeNumberBuilderTile(-1);
  app.removeNumberBuilderTile(2);
  app.removeNumberBuilderTile(0.5);
  assert.deepEqual(app.numberBuilderGame.selected, [2, 4]);
  app.numberBuilderEngine.answered = true;
  app.removeNumberBuilderTile(0);
  assert.deepEqual(app.numberBuilderGame.selected, [2, 4]);
  assert.equal(renders, 1);
});

test('Number Builder does not repeat a number set within a session even with a constant random source', () => {
  const context = loadNumberBuilder();
  const originalRandom = context.Math.random;
  try {
    context.Math.random = () => 0;
    for (const difficulty of Object.keys(context.NumberBuilder.levels)) {
      const questions = toPlain(context.NumberBuilder.generateQuestions(difficulty, 20));
      const sets = questions.map(question => [...question.correctOrder].sort((a, b) => a - b).join(','));
      assert.equal(new Set(sets).size, questions.length, difficulty);
      assert.ok(questions.every(question => new Set(question.options).size === question.correctOrder.length));
    }
  } finally {
    context.Math.random = originalRandom;
  }
});

test('Number Builder provides at least 100 distinct medium and hard sets; easy has 33 finite sets', () => {
  const context = loadNumberBuilder();
  const originalRandom = context.Math.random;
  let seed = 123456789;
  try {
    context.Math.random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
    for (const difficulty of ['easy', 'medium', 'hard']) {
      const sets = new Set();
      for (let round = 0; round < 20; round++) {
        for (const question of context.NumberBuilder.generateQuestions(difficulty, 20)) {
          sets.add([...question.correctOrder].sort((a, b) => a - b).join(','));
        }
      }
      if (difficulty === 'easy') assert.equal(sets.size, 33);
      else assert.ok(sets.size >= 100, `${difficulty}: ${sets.size}`);
    }
  } finally {
    context.Math.random = originalRandom;
  }
});
