(function (root) {
  const name = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const url = value => { try { const parsed = new URL(value); if (!['http:','https:'].includes(parsed.protocol)) return ''; parsed.hash = ''; parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/'; return parsed.href; } catch { return ''; } };
  const sources = recipe => [recipe.sourceUrl, ...(Array.isArray(recipe.sources) ? recipe.sources.map(item => item.url) : [])].map(url).filter(Boolean);
  function find(recipe, existing, excludeId) {
    const title = name(recipe.title), links = sources(recipe);
    return existing.filter(item => item && (!excludeId || item.id !== excludeId) && ((title && name(item.title) === title) || links.some(link => sources(item).includes(link))));
  }
  const api = { find }; if (typeof module !== 'undefined') module.exports = api; if (root) root.RecipeDuplicates = api;
})(typeof window !== 'undefined' ? window : null);
