(function (root) {
  function minutes(value) {
    if (typeof value === 'number') return Number.isInteger(value) && value >= 0 && value <= 10080 ? value : null;
    if (typeof value !== 'string' || !value.trim()) return null;
    const text = value.trim();
    if (/^\d+$/.test(text)) return minutes(Number(text));
    const iso = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/i.exec(text);
    if (iso && (iso[1] || iso[2] || iso[3])) return minutes(Number(iso[1] || 0) * 1440 + Number(iso[2] || 0) * 60 + Number(iso[3] || 0));
    const human = /^(?:(\d+)\s*(?:days?|d)\s*)?(?:(\d+)\s*(?:hours?|hrs?|h)\s*)?(?:(\d+)\s*(?:minutes?|mins?|m))?$/i.exec(text);
    if (human && (human[1] || human[2] || human[3])) return minutes(Number(human[1] || 0) * 1440 + Number(human[2] || 0) * 60 + Number(human[3] || 0));
    return null;
  }
  function total(recipe) {
    const explicit = minutes(recipe.totalMinutes); if (explicit !== null) return explicit;
    const prep = minutes(recipe.prepMinutes), cook = minutes(recipe.cookMinutes);
    if (prep !== null && cook !== null) return minutes(prep + cook);
    return minutes(recipe.time);
  }
  function format(value) {
    const n = minutes(value); if (n === null) return '';
    if (n < 60) return n + ' min';
    return Math.floor(n / 60) + ' hr' + (n % 60 ? ' ' + (n % 60) + ' min' : '');
  }
  const api = { minutes, total, format };
  if (typeof module !== 'undefined') module.exports = api;
  if (root) root.RecipeTime = api;
})(typeof window !== 'undefined' ? window : null);
