import { Parser } from 'htmlparser2';
const hosts = new Set(['www.recipetineats.com','recipetineats.com','sallysbakingaddiction.com','www.sallysbakingaddiction.com','www.lifeloveandsugar.com','lifeloveandsugar.com','feelingfoodish.com','www.feelingfoodish.com','bbcgoodfood.com','www.bbcgoodfood.com','jamieoliver.com','www.jamieoliver.com','budgetbytes.com','www.budgetbytes.com']);
function findRecipe(item) {
  if (Array.isArray(item)) return item.map(findRecipe).find(Boolean);
  if (!item || typeof item !== 'object') return null;
  const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
  if (types.some(type => typeof type === 'string' && /(?:^|\/)Recipe$/i.test(type))) return item;
  return findRecipe(item['@graph']);
}
function extractRecipeTinNotes(html) {
  const candidates = []; let current = null, depth = 0, ignored = 0, lists = [];
  const append = value => { if (current && current.text.length < 20001) current.text += value.slice(0, 20001 - current.text.length); };
  const parser = new Parser({
    onopentag(name, attributes) {
      if (!current && name === 'div' && (attributes.class || '').split(/\s+/).includes('wprm-recipe-notes')) { current = { text: '' }; depth = 1; lists = []; return; }
      if (!current) return; depth++;
      if (name === 'script' || name === 'style') { ignored++; return; }
      if (ignored) return;
      if (name === 'ol') lists.push({ ordered: true, next: 1 });
      if (name === 'ul') lists.push({ ordered: false });
      if (name === 'li') { const list = lists.at(-1); append('\n' + (list?.ordered ? (list.next++) + '. ' : '• ')); }
      else if (['p','br','hr'].includes(name)) append('\n');
    },
    ontext(text) { if (current && !ignored) append(text.replace(/\s+/g, ' ')); },
    onclosetag(name) {
      if (!current) return;
      if (name === 'script' || name === 'style') ignored--;
      else if (!ignored) { if (name === 'ol' || name === 'ul') lists.pop(); if (['p','li','div'].includes(name)) append('\n'); }
      depth--; if (depth === 0) { candidates.push(current.text.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim()); current = null; }
    }
  });
  parser.end(html);
  if (candidates.length > 1) return { notesWarning: 'The page has multiple recipe cards; check the source for notes.' };
  const notes = candidates[0] || '';
  return notes.length > 20000 ? { notes: notes.slice(0, 20000), notesWarning: 'The recipe notes were shortened; check the source for the rest.' } : { notes };
}
export async function importRecipeUrl(input, fetcher = fetch) {
  let url;
  try { url = new URL(input); } catch { throw new Error('Enter a valid recipe URL.'); }
  if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.port || url.username || url.password || url.href.length > 2048) throw new Error('This recipe site is not supported.');
  const sourceUrl = url.href;
  url.hash = '';
  let response;
  try { response = await fetcher(url.href, { redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { Accept: 'text/html', 'User-Agent': 'RavenLlamaRecipeImporter/1.0' } }); }
  catch { throw new Error('Could not reach the recipe site.'); }
  if (!response.ok || !response.body || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) throw new Error('The recipe site refused the request or returned an unsupported page.');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let html = '', size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > 3000000) { await reader.cancel(); throw new Error('The recipe page is too large.'); }
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();
  } finally { reader.releaseLock(); }
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(match[1])) continue;
    try {
      const recipe = findRecipe(JSON.parse(match[2]));
      if (recipe?.name && recipe.recipeIngredient && recipe.recipeInstructions) {
        if (!['www.recipetineats.com','recipetineats.com'].includes(url.hostname)) return { recipe, sourceUrl };
        const { notes, notesWarning } = extractRecipeTinNotes(html);
        const combinedNotes = [typeof recipe.notes === 'string' ? recipe.notes : '', notes].filter(Boolean).join('\n\n');
        const warning = notesWarning || (combinedNotes.length > 20000 ? 'The recipe notes were shortened; check the source for the rest.' : '');
        const imported = combinedNotes ? { ...recipe, notes: combinedNotes.slice(0, 20000) } : recipe;
        return { recipe: imported, sourceUrl, ...(warning ? { notesWarning: warning } : {}) };
      }
    } catch { /* Ignore unrelated or malformed structured data. */ }
  }
  throw new Error('No structured recipe was found on that page.');
}
