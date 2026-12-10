const test = require('node:test');
const assert = require('node:assert/strict');
const { captureRecipeFromPage } = require('../../extensions/nest-recipe-capture/popup.js');

test('captures structured recipe fields and a clean source URL', () => {
  const previousDocument = global.document, previousLocation = global.location;
  try {
    global.location = { href: 'https://www.allrecipes.com/recipe/123/?tracking=secret#recipe' };
    global.document = { querySelectorAll: () => [{ textContent: '{bad json' }, { textContent: JSON.stringify({ '@graph': [{ '@type': 'Recipe', name: 'Cake', recipeIngredient: ['Flour'], recipeInstructions: [{ text: 'Bake' }], author: 'Not copied' }] }) }] };
    const recipe = JSON.parse(captureRecipeFromPage());
    assert.equal(recipe.name, 'Cake');
    assert.equal(recipe.sourceUrl, 'https://www.allrecipes.com/recipe/123/#recipe');
    assert.equal(recipe.author, undefined);
    assert.deepEqual(recipe.recipeIngredient, ['Flour']);
  } finally { global.document = previousDocument; global.location = previousLocation; }
});

test('reports pages with no recipe without collecting other content', () => {
  const previousDocument = global.document, previousLocation = global.location;
  try {
    global.location = { href: 'https://www.taste.com.au/recipes/test/' };
    global.document = { querySelectorAll: () => [{ textContent: JSON.stringify({ '@type': 'Article', name: 'Not a recipe' }) }] };
    assert.throws(() => captureRecipeFromPage(), /No structured recipe/);
  } finally { global.document = previousDocument; global.location = previousLocation; }
});
