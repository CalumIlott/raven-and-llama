import test from 'node:test';
import assert from 'node:assert/strict';
import { importRecipeUrl } from '../../lib/recipe-import.mjs';

test('imports recipe JSON-LD from an allowed URL and preserves the original link', async () => {
  const recipe = { '@type': 'Recipe', name: 'Cake', recipeIngredient: ['Flour'], recipeInstructions: ['Bake'] };
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://www.recipetineats.com/cake/');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers['User-Agent'], 'RavenLlamaRecipeImporter/1.0');
    return new Response(`<script type="application/ld+json">${JSON.stringify({ '@graph': [recipe] })}</script>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  };
  assert.deepEqual(await importRecipeUrl('https://www.recipetineats.com/cake/#recipe', fetcher), { recipe, sourceUrl: 'https://www.recipetineats.com/cake/#recipe' });
});

test('rejects unsupported destinations and redirects without fetching them', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }); };
  for (const url of ['https://127.0.0.1/', 'https://www.recipetineats.com.evil.test/', 'https://user@www.recipetineats.com/', 'http://www.recipetineats.com/']) await assert.rejects(importRecipeUrl(url, fetcher));
  assert.equal(calls, 0);
  await assert.rejects(importRecipeUrl('https://www.recipetineats.com/a', fetcher));
  assert.equal(calls, 1);
});

test('rejects oversized pages and non-HTML responses', async () => {
  const address = 'https://www.recipetineats.com/cake/';
  await assert.rejects(importRecipeUrl(address, async () => new Response('x'.repeat(3000001), { headers: { 'content-type': 'text/html' } })), /too large/);
  await assert.rejects(importRecipeUrl(address, async () => new Response('{}', { headers: { 'content-type': 'application/json' } })), /unsupported page/);
});

test('imports structured recipes from the added supported sites', async () => {
  const recipe = { '@type': 'Recipe', name: 'Dinner', recipeIngredient: ['Pasta'], recipeInstructions: ['Cook'] };
  for (const host of ['www.bbcgoodfood.com', 'bbcgoodfood.com', 'www.jamieoliver.com', 'jamieoliver.com', 'www.budgetbytes.com', 'budgetbytes.com']) {
    const url = `https://${host}/recipes/dinner#recipe`;
    const imported = await importRecipeUrl(url, async (requested, options) => {
      assert.equal(requested, `https://${host}/recipes/dinner`);
      assert.equal(options.redirect, 'manual');
      return new Response(`<script type="application/ld+json">${JSON.stringify(recipe)}</script>`, { headers: { 'content-type': 'text/html' } });
    });
    assert.equal(imported.sourceUrl, url);
    assert.equal(imported.recipe.name, recipe.name);
  }
  for (const host of ['bbcgoodfood.com.evil.example', 'fakejamieoliver.com', 'budgetbytes.com.evil.example']) {
    await assert.rejects(importRecipeUrl(`https://${host}/recipes/dinner`, () => { throw new Error('must not fetch'); }), /not supported/);
  }
});


test('imports RecipeTin Eats recipe-card notes as plain text without unrelated content', async () => {
  const recipe = { '@type':'Recipe', name:'Pudding', recipeIngredient:['Dates'], recipeInstructions:['Bake'] };
  const page = `<script type="application/ld+json">${JSON.stringify(recipe)}</script><div class="wprm-recipe-notes-container"><h3>Recipe Notes:</h3><div class="wprm-recipe-notes"><p>Make ahead &amp; freeze.</p><ol><li>Use <strong>fresh</strong> dates.</li><li>Serve warm.<script>not a note</script></li></ol></div></div><p>Unrelated comments</p>`;
  const result = await importRecipeUrl('https://www.recipetineats.com/example/', async () => new Response(page, { headers:{'content-type':'text/html'} }));
  assert.match(result.recipe.notes, /Make ahead & freeze/);
  assert.match(result.recipe.notes, /1\. Use fresh dates/);
  assert.match(result.recipe.notes, /2\. Serve warm/);
  assert.doesNotMatch(result.recipe.notes, /not a note|Unrelated|<strong>/);
});

test('does not guess which notes belong to a page with multiple recipe cards', async () => {
  const recipe = { '@type':'Recipe', name:'Pudding', recipeIngredient:['Dates'], recipeInstructions:['Bake'] };
  const page = `<script type="application/ld+json">${JSON.stringify(recipe)}</script><div class="wprm-recipe-notes">First recipe</div><div class="wprm-recipe-notes">Other recipe</div>`;
  const result = await importRecipeUrl('https://www.recipetineats.com/example/', async () => new Response(page, { headers:{'content-type':'text/html'} }));
  assert.equal(result.recipe.notes, undefined);
  assert.match(result.notesWarning, /multiple/i);
});


test('reports when recipe notes exceed the supported size', async () => {
  const recipe = { '@type':'Recipe', name:'Cake', recipeIngredient:['Flour'], recipeInstructions:['Bake'] };
  const html = `<script type="application/ld+json">${JSON.stringify(recipe)}</script><div class="wprm-recipe-notes">${'a'.repeat(21000)}</div>`;
  const result = await importRecipeUrl('https://www.recipetineats.com/cake/', async () => new Response(html, { headers:{'content-type':'text/html'} }));
  assert.equal(result.recipe.notes.length, 20000);
  assert.match(result.notesWarning, /shortened/);
});
