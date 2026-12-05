const hosts = new Set(['www.recipetineats.com','recipetineats.com','sallysbakingaddiction.com','www.sallysbakingaddiction.com','www.lifeloveandsugar.com','lifeloveandsugar.com','feelingfoodish.com','www.feelingfoodish.com','bbcgoodfood.com','www.bbcgoodfood.com','jamieoliver.com','www.jamieoliver.com','budgetbytes.com','www.budgetbytes.com']);
function findRecipe(item) {
  if (Array.isArray(item)) return item.map(findRecipe).find(Boolean);
  if (!item || typeof item !== 'object') return null;
  const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
  if (types.some(type => typeof type === 'string' && /(?:^|\/)Recipe$/i.test(type))) return item;
  return findRecipe(item['@graph']);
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
      if (recipe?.name && recipe.recipeIngredient && recipe.recipeInstructions) return { recipe, sourceUrl };
    } catch { /* Ignore unrelated or malformed structured data. */ }
  }
  throw new Error('No structured recipe was found on that page.');
}
