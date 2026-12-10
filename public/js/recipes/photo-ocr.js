(function (root) {
  function parseRecipeText(text) {
    const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const result = { title: '', ingredients: '', instructions: '', servings: '', time: '', notes: '' };
    let section = 'intro'; const ingredients = [], instructions = [], other = [];
    for (const line of lines) {
      if (/^ingredients\s*:?$/i.test(line)) { section = 'ingredients'; continue; }
      if (/^(method|instructions|directions|preparation)\s*:?$/i.test(line)) { section = 'instructions'; continue; }
      if (section === 'ingredients') ingredients.push(line);
      else if (section === 'instructions') instructions.push(line);
      else if (!result.title) result.title = line.slice(0, 120);
      else other.push(line);
    }
    result.ingredients = ingredients.join('\n').slice(0, 12000);
    result.instructions = instructions.join('\n').slice(0, 20000);
    result.notes = other.join('\n').slice(0, 4000);
    return result;
  }
  async function readOnDevice(file, progress) {
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10000000) throw new Error('Choose a JPEG, PNG or WebP image under 10 MB.');
    if (!root.Tesseract) await new Promise((resolve, reject) => {
      const script = document.createElement('script'); script.src = '/js/vendor/ocr/tesseract.min.js';
      script.onload = resolve; script.onerror = () => reject(new Error('Could not load the on-device reader.')); document.head.appendChild(script);
    });
    const worker = await root.Tesseract.createWorker('eng', 1, { workerPath: '/js/vendor/ocr/worker.min.js', corePath: '/js/vendor/ocr', langPath: '/js/vendor/ocr', workerBlobURL: false, cacheMethod: 'none', logger: progress });
    try { const result = await worker.recognize(file); return { text: result.data.text, recipe: parseRecipeText(result.data.text) }; }
    finally { await worker.terminate(); }
  }
  const api = { parseRecipeText, readOnDevice };
  if (typeof module !== 'undefined') module.exports = api;
  if (root) root.RecipePhoto = api;
})(typeof window !== 'undefined' ? window : null);
