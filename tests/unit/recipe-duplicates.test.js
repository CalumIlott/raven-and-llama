const { test } = require('node:test');
const assert = require('node:assert/strict');
const d = require('../../public/js/recipes/duplicates.js');

test('detects exact normalized names and source URLs without matching unrelated recipes', () => {
  const entries=[{id:'one',title:'  Sticky  Pudding ',sourceUrl:'https://example.com/cake/#recipe'},{id:'two',title:'Soup',sources:[{url:'https://example.com/soup'}]}];
  assert.equal(d.find({title:'sticky pudding'},entries).length,1);
  assert.equal(d.find({title:'Variant',sourceUrl:'https://example.com/cake/'},entries).length,1);
  assert.equal(d.find({title:'Soup'},entries,'two').length,0);
  assert.equal(d.find({title:'Soup with rice'},entries).length,0);
  assert.equal(d.find({title:''},entries).length,0);
  assert.equal(d.find({title:'Cake'},[{title:'cake'}]).length,1);
});
