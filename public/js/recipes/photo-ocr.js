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
  async function prepareImage(file, turns = 0, crop = {}) {
    if (!file || !file.type.startsWith('image/') || file.size > 25000000) throw new Error('Choose an image under 25 MB.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('This browser cannot open that image format. Try a JPEG or PNG.'); }
    try {
      const rotation = ((turns % 4) + 4) % 4;
      const inputScale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height)); const inputWidth = Math.max(1, Math.round(bitmap.width * inputScale)), inputHeight = Math.max(1, Math.round(bitmap.height * inputScale));
      const rotated = document.createElement('canvas'); rotated.width = rotation % 2 ? inputHeight : inputWidth; rotated.height = rotation % 2 ? inputWidth : inputHeight;
      const context = rotated.getContext('2d'); context.translate(rotated.width / 2, rotated.height / 2); context.rotate(rotation * Math.PI / 2); context.drawImage(bitmap, -inputWidth / 2, -inputHeight / 2, inputWidth, inputHeight);
      const left = Number(crop.left || 0), right = Number(crop.right || 0), top = Number(crop.top || 0), bottom = Number(crop.bottom || 0);
      if ([left,right,top,bottom].some(n => !Number.isFinite(n) || n < 0 || n > 45) || left + right >= 90 || top + bottom >= 90) throw new Error('Crop values must be between 0 and 45 percent per edge.');
      const x = rotated.width * left / 100, y = rotated.height * top / 100, width = rotated.width * (100-left-right) / 100, height = rotated.height * (100-top-bottom) / 100;
      const scale = Math.min(1, 2400 / Math.max(width, height)); const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext('2d').drawImage(rotated, x, y, width, height, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9)); if (!blob) throw new Error('Could not prepare this photo.');
      return new File([blob], 'recipe-photo.jpg', { type: 'image/jpeg' });
    } finally { bitmap.close(); }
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
  const api = { parseRecipeText, prepareImage, readOnDevice };
  if (typeof module !== 'undefined') module.exports = api;
  if (root) root.RecipePhoto = api;
})(typeof window !== 'undefined' ? window : null);
