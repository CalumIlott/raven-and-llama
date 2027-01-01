const assert = require('node:assert/strict');
const test = require('node:test');
const { createBrowserContext, loadBrowserScripts } = require('../helpers/load-browser-scripts');
function loadGame() {
  const context = createBrowserContext();
  context.App = class {};
  return loadBrowserScripts(context, 'public/js/spelling/word-builder.js').WordBuilder;
}

test('word builder enforces letter counts, shorter words and duplicate discoveries', () => {
  const game = loadGame();
  const puzzle = { source: 'butterfly', words: ['butter', 'fly', 'try'] };
  assert.equal(game.check(puzzle, '  BUTTER  ', []).status, 'found');
  assert.equal(game.check(puzzle, 'butter', ['butter']).status, 'duplicate');
  assert.equal(game.check(puzzle, 'buff', []).status, 'letters');
  assert.equal(game.check(puzzle, 'butterfly', []).status, 'length');
  assert.equal(game.check(puzzle, 'xy', []).status, 'length');
  assert.equal(game.check(puzzle, 'but', []).status, 'unlisted');
  assert.equal(game.check(puzzle, 'try!', []).status, 'letters');
});

test('word builder puzzles use distinct sources and valid, unique smaller words', () => {
  const game = loadGame();
  assert.ok(game.puzzles.length >= 100);
  for (const [level, min, max] of [['easy', 6, 7], ['medium', 8, 9], ['hard', 10, 12]]) {
    const puzzles = game.getPuzzles(level);
    assert.ok(puzzles.length >= 30, level + ' should have at least 30 puzzles');
    assert.ok(puzzles.every(puzzle => puzzle.source.length >= min && puzzle.source.length <= max));
  }
  assert.equal(new Set(game.puzzles.map(p => [...p.source].sort().join(''))).size, game.puzzles.length);
  assert.equal(new Set(game.puzzles.map(p => p.source)).size, game.puzzles.length);
  for (const puzzle of game.puzzles) {
    assert.ok(puzzle.words.length >= 10);
    assert.equal(new Set(puzzle.words).size, puzzle.words.length);
    for (const word of puzzle.words) assert.equal(game.check(puzzle, word, []).status, 'found', `${puzzle.source}: ${word}`);
  }
});

test('each level cycles through its full pool and falls back safely for an invalid level', () => {
  const context = createBrowserContext({ document: { getElementById: () => null } });
  context.App = class {};
  loadBrowserScripts(context, 'public/js/spelling/word-builder.js');
  const app = new context.App();
  app.renderWordBuilder = () => {};
  for (const level of ['easy', 'medium', 'hard']) {
    app.startWordBuilder(level, 0);
    const seen = new Set();
    for (let i = 0; i < 35; i++) {
      assert.equal(app.wordBuilderGame.difficulty, level);
      seen.add(app.wordBuilderGame.puzzles[app.wordBuilderGame.index].source);
      app.startWordBuilder(level, app.wordBuilderGame.index + 1);
    }
    assert.equal(seen.size, 35);
    assert.equal(app.wordBuilderGame.index, 0);
  }
  app.startWordBuilder('not-a-level', 0);
  assert.equal(app.wordBuilderGame.difficulty, 'medium');
});

test('word builder tracks available repeated letters and stops at input length', () => {
  const game = loadGame();
  assert.deepEqual(Array.from(game.availableTiles('butterfly', 't')), [true, true, false, true, true, true, true, true, true]);
  assert.deepEqual(Array.from(game.availableTiles('butterfly', 'tt')), [true, true, false, false, true, true, true, true, true]);
  assert.ok(Array.from(game.availableTiles('butterfly', 'xxxxxxxxx')).every(available => !available));
});
