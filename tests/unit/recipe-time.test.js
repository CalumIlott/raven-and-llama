const { test } = require('node:test');
const assert = require('node:assert/strict');
const t = require('../../public/js/recipes/recipe-time.js');

test('parses structured and legacy durations without guessing unrecognised text', () => {
  for (const [value, expected] of [['PT15M',15],['PT1H30M',90],['P1DT2H',1560],['2 hours 15 minutes',135],['20 min',20],[0,0],['0',0],['overnight',null],['PT1S',null],[-1,null],[10081,null]]) assert.equal(t.minutes(value),expected,String(value));
});

test('uses explicit total, then complete prep and cook, then legacy time', () => {
  assert.equal(t.total({prepMinutes:15,cookMinutes:35,totalMinutes:60,time:'99 min'}),60);
  assert.equal(t.total({prepMinutes:15,cookMinutes:35}),50);
  assert.equal(t.total({prepMinutes:15,time:'40 min'}),40);
  assert.equal(t.total({prepMinutes:15}),null);
  assert.equal(t.format(75),'1 hr 15 min');
});
