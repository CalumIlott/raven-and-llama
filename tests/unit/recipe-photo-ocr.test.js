const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRecipeText } = require('../../public/js/recipes/photo-ocr.js');
test('splits recognisable recipe headings without inventing quantities', () => {
  assert.deepEqual(parseRecipeText('Cake\nIngredients\n2 eggs\n1 cup flour\nMethod\nMix\nBake'), { title: 'Cake', ingredients: '2 eggs\n1 cup flour', instructions: 'Mix\nBake', servings: '', time: '', notes: '' });
});
test('preserves unstructured OCR text for review when headings are missing', () => {
  const result = parseRecipeText('Family cake\n2 eggs\nBake 30 min');
  assert.equal(result.title, 'Family cake');
  assert.equal(result.ingredients, '');
  assert.match(result.notes, /2 eggs/);
});
