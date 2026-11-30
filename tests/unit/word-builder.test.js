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
  assert.ok(game.puzzles.length >= 6);
  assert.equal(new Set(game.puzzles.map(p => p.source)).size, game.puzzles.length);
  for (const puzzle of game.puzzles) {
    assert.ok(puzzle.words.length >= 10);
    assert.equal(new Set(puzzle.words).size, puzzle.words.length);
    for (const word of puzzle.words) assert.equal(game.check(puzzle, word, []).status, 'found', `${puzzle.source}: ${word}`);
  }
});
