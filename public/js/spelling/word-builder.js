// A small, curated starter vocabulary; other valid words may also be possible.
const WORD_BUILDER_PUZZLES = [
  { source: 'butterfly', words: ['butter', 'fly', 'try', 'bet', 'but', 'buy', 'bye', 'elf', 'let', 'rub', 'tub', 'true', 'flute', 'fuel', 'left', 'blue', 'fry', 'flutter'] },
  { source: 'rainbow', words: ['rain', 'bow', 'row', 'bar', 'ban', 'bin', 'air', 'war', 'win', 'own', 'now', 'brain', 'barn', 'born', 'iron'] },
  { source: 'elephant', words: ['ant', 'hat', 'hen', 'pen', 'pet', 'tea', 'ten', 'the', 'net', 'pan', 'plant', 'plate', 'plane', 'heat', 'late', 'leap'] },
  { source: 'sunflower', words: ['sun', 'flower', 'flow', 'flour', 'four', 'our', 'owl', 'snow', 'slow', 'low', 'own', 'run', 'fun', 'few', 'new', 'rose'] },
  { source: 'dinosaur', words: ['dino', 'rain', 'sand', 'said', 'road', 'iron', 'round', 'rods', 'sour', 'sound', 'radios', 'adios', 'soda'] },
  { source: 'chocolate', words: ['cat', 'coat', 'coal', 'chat', 'teach', 'each', 'lace', 'late', 'tale', 'heal', 'heat', 'hotel', 'echo'] }
];

const WordBuilder = {
  puzzles: WORD_BUILDER_PUZZLES,
  check(puzzle, input, found) {
    const word = String(input).trim().toLowerCase();
    if (word.length < 3 || word.length >= puzzle.source.length) return { status: 'length', word };
    const letters = [...puzzle.source];
    for (const letter of word) {
      const index = letters.indexOf(letter);
      if (index < 0) return { status: 'letters', word };
      letters.splice(index, 1);
    }
    if (found.includes(word)) return { status: 'duplicate', word };
    return { status: puzzle.words.includes(word) ? 'found' : 'unlisted', word };
  }
};
window.WordBuilder = WordBuilder;

Object.assign(App.prototype, {
  startWordBuilder(index = 0) {
    this.currentView = 'spelling-word-builder';
    this.wordBuilderGame = { index: ((index % WordBuilder.puzzles.length) + WordBuilder.puzzles.length) % WordBuilder.puzzles.length, found: [] };
    this.renderWordBuilder();
    document.getElementById('word-builder-input')?.focus();
  },
  renderWordBuilder() {
    const main = document.getElementById('app-main');
    const game = this.wordBuilderGame;
    if (!main || !game) return;
    const puzzle = WordBuilder.puzzles[game.index];
    main.dataset.page = 'spelling';
    main.innerHTML = `
      <div class="play-shell play-shell--spelling max-w-3xl mx-auto px-4 py-6">
        <div class="play-hud flex items-center justify-between mb-6">
          <button type="button" data-action="spelling-home" class="play-hud__exit font-bold">← Back to Spelling &amp; Words</button>
          <span class="play-hud__title">Word Builder</span>
        </div>
        <section class="play-question-card spelling-question-card rounded-3xl p-5 sm:p-7">
          <h1 class="play-prompt font-ninja text-3xl font-bold">Word Builder</h1>
          <p class="mt-3">Make smaller words of at least 3 letters. Use each letter no more times than it appears in the big word.</p>
          <p class="mt-4">Big word: <strong class="text-2xl tracking-wide">${puzzle.source.toUpperCase()}</strong></p>
          <p class="mt-2 text-sm">Type a word or tap the letters. Our starter word list is not complete, so other real words may be possible.</p>
          <form id="word-builder-form" class="mt-4">
            <label for="word-builder-input" class="block font-bold">Your smaller word</label>
            <input id="word-builder-input" class="mt-2 w-full rounded-xl border border-slate-500 bg-white px-4 py-3 text-slate-950" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="${puzzle.source.length}" aria-describedby="word-builder-status">
          <div id="word-builder-tiles" class="flex flex-wrap gap-2 mt-4" role="group" aria-label="Available letters">
            ${[...puzzle.source].map((letter, i) => `<button type="button" data-word-builder-letter="${letter}" data-letter-index="${i}" class="spelling-letter-button w-11 h-11 rounded-xl border text-xl font-bold disabled:opacity-40" aria-label="Add letter ${letter.toUpperCase()}">${letter.toUpperCase()}</button>`).join('')}
          </div>
            <div class="spelling-jumble-actions">
              <button type="submit">Check word</button>
              <button type="button" id="word-builder-clear">Clear</button>
              <button type="button" id="word-builder-next">New big word</button>
            </div>
          </form>
          <p id="word-builder-status" role="status" aria-live="polite" class="mt-4"></p>
          <h2 class="font-bold mt-5">Words found: <span id="word-builder-count">0</span> / ${puzzle.words.length}</h2>
          <ul id="word-builder-found" class="flex flex-wrap gap-2 mt-2" aria-label="Words found"></ul>
          <details class="mt-5"><summary class="font-bold cursor-pointer">Show the starter word list</summary><p class="mt-2">${puzzle.words.join(', ')}</p></details>
        </section>
      </div>`;
    const input = main.querySelector('#word-builder-input');
    const status = main.querySelector('#word-builder-status');
    const tiles = [...main.querySelectorAll('[data-word-builder-letter]')];
    const updateTiles = () => {
      const used = [...input.value.toLowerCase()];
      for (const tile of tiles) {
        const i = used.indexOf(tile.dataset.wordBuilderLetter);
        tile.disabled = i >= 0;
        if (i >= 0) used.splice(i, 1);
      }
    };
    input.addEventListener('input', updateTiles);
    tiles.forEach(tile => tile.addEventListener('click', () => {
      input.value += tile.dataset.wordBuilderLetter;
      updateTiles();
      input.focus();
    }));
    main.querySelector('#word-builder-clear').addEventListener('click', () => {
      input.value = ''; updateTiles(); status.textContent = 'Letters cleared.'; input.focus();
    });
    main.querySelector('#word-builder-next').addEventListener('click', () => {
      this.startWordBuilder(game.index + 1);
    });
    main.querySelector('#word-builder-form').addEventListener('submit', event => {
      event.preventDefault();
      const result = WordBuilder.check(puzzle, input.value, game.found);
      const messages = {
        length: 'Use at least 3 letters and make a word shorter than the big word.',
        letters: 'Use only the available letters, no more times than they appear.',
        duplicate: 'You already found that word. Try another.',
        unlisted: 'That word is not in our starter list. It may still be a real word.',
        found: `Found ${result.word}! Try another.`
      };
      status.textContent = messages[result.status];
      if (result.status === 'found') {
        game.found.push(result.word);
        if (game.found.length === puzzle.words.length) status.textContent = 'You found every word in this starter list!';
        const item = document.createElement('li');
        item.textContent = result.word;
        main.querySelector('#word-builder-found').appendChild(item);
        main.querySelector('#word-builder-count').textContent = String(game.found.length);
        input.value = ''; updateTiles();
      }
      input.focus();
    });
  }
});
