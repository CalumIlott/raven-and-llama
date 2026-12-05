const assert = require('node:assert/strict');
const test = require('node:test');
const { createBrowserContext, loadBrowserScripts } = require('../helpers/load-browser-scripts');

test('feedback lasts until its timer and a newer action replaces the old timer', () => {
  const callbacks = new Map();
  let nextId = 0;
  const context = createBrowserContext({
    setTimeout: (callback, delay) => { assert.equal(delay, 750); callbacks.set(++nextId, callback); return nextId; },
    clearTimeout: id => callbacks.delete(id)
  });
  context.eval = source => require('node:vm').runInContext(source, context);
  context.eval('class App {}; window.app = new App();');
  loadBrowserScripts(context, 'public/js/games/hub.js');
  const app = context.app;
  app.currentView = 'critter-catch';
  app.critterCatchState = { running: true, feedback: null };
  let renders = 0;
  app.renderCritterCatchBoard = () => { renders++; };
  app.setCritterCatchFeedback(1, 'miss');
  assert.equal(app.critterCatchState.feedback.type, 'miss');
  app.setCritterCatchFeedback(2, 'catch');
  assert.equal(callbacks.size, 1);
  assert.equal(app.critterCatchState.feedback.type, 'catch');
  const [timerId, callback] = callbacks.entries().next().value;
  callbacks.delete(timerId);
  callback();
  assert.equal(app.critterCatchState.feedback, null);
  assert.equal(renders, 1);
  app.setCritterCatchFeedback(3, 'miss');
  app.stopCritterCatch();
  assert.equal(callbacks.size, 0);
  assert.equal(app.critterCatchFeedbackTimer, null);
});
