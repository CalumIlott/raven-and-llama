function captureRecipeFromPage() {
  const find = value => {
    if (Array.isArray(value)) return value.map(find).find(Boolean);
    if (!value || typeof value !== 'object') return null;
    const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
    if (types.some(type => typeof type === 'string' && /(?:^|\/)Recipe$/i.test(type))) return value;
    return value['@graph'] ? find(value['@graph']) : null;
  };
  const page = new URL(location.href);
  if (!['http:', 'https:'].includes(page.protocol)) throw new Error('Open a recipe web page first.');
  page.username = ''; page.password = ''; page.search = '';
  for (const element of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const recipe = find(JSON.parse(element.textContent));
      if (!recipe || typeof recipe.name !== 'string' || !recipe.recipeIngredient || !recipe.recipeInstructions) continue;
      const result = { '@type': 'Recipe', name: recipe.name, recipeCategory: recipe.recipeCategory || '', recipeIngredient: recipe.recipeIngredient, recipeInstructions: recipe.recipeInstructions, recipeYield: recipe.recipeYield || '', totalTime: recipe.totalTime || '', sourceUrl: page.href };
      const json = JSON.stringify(result);
      if (json.length > 100000) throw new Error('Recipe data is too large to copy.');
      return json;
    } catch (error) { if (error.message === 'Recipe data is too large to copy.') throw error; }
  }
  throw new Error('No structured recipe was found. You can still enter the recipe manually.');
}

if (typeof module !== 'undefined') module.exports = { captureRecipeFromPage };
if (typeof chrome !== 'undefined' && chrome.scripting) {
  document.getElementById('capture').addEventListener('click', async event => {
    const button = event.currentTarget, status = document.getElementById('status');
    button.disabled = true; status.textContent = 'Reading this page...';
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('Open a recipe web page first.');
      const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: captureRecipeFromPage });
      await navigator.clipboard.writeText(result.result);
      status.textContent = 'Copied. In The Nest Kitchen, choose Add a recipe, open JSON import, paste, and review before saving.';
    } catch (error) { status.textContent = error.message || 'Could not read this page.'; }
    finally { button.disabled = false; }
  });
}
