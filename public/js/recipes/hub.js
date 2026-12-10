(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const empty = () => ({ title: '', category: '', ingredients: '', instructions: '', notes: '', servings: '', time: '', sourceUrl: '', photo: '', public: true });
  const lines = value => Array.isArray(value) ? value.map(item => typeof item === 'string' ? item : item?.text || item?.name || '').filter(Boolean).join('\n') : String(value || '');
  function importedRecipe(raw) {
    const find = value => {
      if (Array.isArray(value)) return value.map(find).find(Boolean);
      if (!value || typeof value !== 'object') return null;
      if (value['@graph']) return find(value['@graph']);
      const type = value['@type'];
      if (type && !(Array.isArray(type) ? type : [type]).some(t => String(t).toLowerCase().endsWith('recipe'))) return null;
      return value;
    };
    const data = find(raw);
    if (!data) throw new Error('No recipe found in that JSON.');
    const steps = value => Array.isArray(value) ? value.flatMap(step => step?.itemListElement ? [steps(step.itemListElement)] : [typeof step === 'string' ? step : step?.text || step?.name || '']).filter(Boolean).join('\n') : lines(value);
    return { ...empty(), title: data.title || data.name || '', category: lines(data.category || data.recipeCategory), ingredients: lines(data.ingredients || data.recipeIngredient), instructions: steps(data.instructions || data.recipeInstructions), notes: data.notes || '', servings: lines(data.servings || data.recipeYield), time: data.time || data.totalTime || '', sourceUrl: data.sourceUrl || data.url || '' };
  }
  function recipeLines(text, section, notes) {
    return text.split('\n').map(line => {
      const note = (notes || []).find(entry => entry.section === section && entry.line === line.trim());
      return `<li>${esc(line)}${note ? `<p class="nest-line-note">Note: ${esc(note.note)}</p>` : ''}</li>`;
    }).join('');
  }  async function photoData(file) {
    if (!file) return '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.');
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    let image = canvas.toDataURL('image/jpeg', 0.7);
    if (image.length > 90000) image = canvas.toDataURL('image/jpeg', 0.4);
    if (image.length > 90000) throw new Error('That image is too detailed; try a smaller image.');
    return image;
  }
  async function photoForVision(file) {
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10000000) throw new Error('Choose a JPEG, PNG or WebP image under 10 MB.');
    const bitmap = await createImageBitmap(file), canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    let image = canvas.toDataURL('image/jpeg', .8);
    if (image.length > 1000000) image = canvas.toDataURL('image/jpeg', .5);
    if (image.length > 1000000) throw new Error('The photo is too detailed. Try a smaller photo.');
    return image;
  }
  async function api(path, options) {
    const response = await fetch(path, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Unable to complete the request.');
    return body;
  }
  Object.assign(App.prototype, {
    async showRecipeHub() {
      this.currentView = 'recipes'; this.navigateToPath('/recipes'); this.updateHeader();
      const loadId = this.nestLoadId = (this.nestLoadId || 0) + 1;
      const main = document.getElementById('app-main'); main.dataset.page = 'recipes';
      main.innerHTML = '<div class="nest-shell"><p role="status">Loading recipes…</p></div>';
      try {
        const recipes = [];
        let offset = 0;
        do {
          const page = await api(`/api/recipes?offset=${offset}`);
          if (this.currentView !== 'recipes' || this.nestLoadId !== loadId) return;
          recipes.push(...page.recipes); offset = page.nextOffset;
        } while (offset !== null);
        this.nestRecipes = recipes; this.renderRecipeHub();
      } catch (error) { if (this.currentView === 'recipes' && this.nestLoadId === loadId) main.innerHTML = `<div class="nest-shell"><p role="alert">${esc(error.message)}</p><button data-action="home">Back home</button></div>`; }
    },
    renderRecipeHub() {
      const main = document.getElementById('app-main');
      const signedIn = ProfileManager.isAuthenticated();
      main.innerHTML = `<div class="nest-shell">
        <button data-action="home" class="nest-back">← Back home</button>
        <header class="nest-hero"><img src="assets/nest-kitchen.svg" alt=""><div><p class="nest-eyebrow">Raven &amp; Llama</p><h1>The Nest Kitchen</h1><p>All the recipes you love, together in one cosy place.</p></div></header>
        <div class="nest-toolbar"><div><h2>Recipe collection</h2><p>Search by name, category or ingredient.</p></div>${signedIn ? '<button type="button" class="nest-primary" id="nest-add">+ Add a recipe</button>' : '<button type="button" data-action="account-open" class="nest-primary">Sign in to add recipes</button>'}</div>
        <label class="nest-search">Search recipes <input type="search" id="nest-search" placeholder="Try pasta, tomato or dinner"></label>
        <div id="nest-results" class="nest-grid" aria-live="polite"></div><div id="nest-panel"></div>
      </div>`;
      const results = main.querySelector('#nest-results');
      const renderResults = () => {
        const terms = main.querySelector('#nest-search').value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
        const matches = this.nestRecipes.filter(r => { const haystack = `${r.title} ${r.category} ${r.ingredients} ${(r.tags || []).join(" ")}`.toLocaleLowerCase(); return terms.every(term => haystack.includes(term)); });
        results.innerHTML = matches.length ? matches.map(r => `<button type="button" class="nest-card" data-recipe-id="${esc(r.id)}">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : '<span class="nest-card-placeholder" aria-hidden="true">🍲</span>'}<span class="nest-card-body"><small>${esc(r.category || 'Recipe')} · ${r.public ? 'Public' : 'Private'}</small><strong>${esc(r.title)}</strong><span>By ${esc(r.author)}${r.time ? ` · ${esc(r.time)}` : ''}</span></span></button>`).join('') : '<p>No recipes found. Try another search or add a favourite.</p>';
      };
      main.querySelector('#nest-search').addEventListener('input', renderResults);
      main.querySelector('#nest-add')?.addEventListener('click', () => this.renderRecipeForm());
      results.addEventListener('click', event => { const button = event.target.closest('[data-recipe-id]'); if (button) this.renderRecipeDetail(this.nestRecipes.find(r => r.id === button.dataset.recipeId)); });
      renderResults();
    },
    renderRecipeDetail(recipe) {
      if (!recipe) return;
      const panel = document.getElementById('nest-panel');
      panel.innerHTML = `<section class="nest-panel" aria-labelledby="nest-detail-title"><button type="button" class="nest-close">Close</button>${recipe.photo ? `<img class="nest-detail-photo" src="${esc(recipe.photo)}" alt="">` : ''}<p class="nest-eyebrow">${esc(recipe.category || 'Recipe')} · ${recipe.public ? 'Public' : 'Private'}</p><h2 id="nest-detail-title">${esc(recipe.title)}</h2><p>Added by ${esc(recipe.author)}${recipe.servings ? ` · Serves ${esc(recipe.servings)}` : ''}${recipe.time ? ` · ${esc(recipe.time)}` : ''}</p><h3>Ingredients</h3><ul>${recipeLines(recipe.ingredients, 'ingredients', recipe.lineNotes)}</ul><h3>Method</h3><ol>${recipeLines(recipe.instructions, 'instructions', recipe.lineNotes)}</ol>${recipe.notes ? `<h3>Notes</h3><p class="nest-pre">${esc(recipe.notes)}</p>` : ''}${(recipe.tags || []).length ? `<p>Tags: ${esc(recipe.tags.join(', '))}</p>` : ''}${(recipe.sources || []).length ? `<h3>Sources</h3><ul>${recipe.sources.map(source => `<li>${source.url ? `<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label || source.url)}</a>` : esc(source.label)}</li>`).join('')}</ul>` : ''}${recipe.sourceUrl ? `<p><a href="${esc(recipe.sourceUrl)}" target="_blank" rel="noopener noreferrer">View original recipe ↗</a></p>` : ''}${recipe.mine ? '<div class="nest-actions"><button type="button" class="nest-primary nest-edit">Edit recipe</button><button type="button" class="nest-delete">Delete recipe</button></div>' : ''}</section>`;
      panel.querySelector('.nest-close').onclick = () => { panel.innerHTML = ''; };
      panel.querySelector('.nest-edit')?.addEventListener('click', () => this.renderRecipeForm(recipe));
      panel.querySelector('.nest-delete')?.addEventListener('click', async () => { if (!confirm('Delete this recipe?')) return; try { await api(`/api/recipes/${recipe.id}`, { method: 'DELETE' }); await this.showRecipeHub(); } catch (error) { alert(error.message); } });
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    renderRecipeForm(recipe = empty()) {
      const panel = document.getElementById('nest-panel');
      panel.innerHTML = `<section class="nest-panel" aria-labelledby="nest-form-title"><button type="button" class="nest-close">Close</button><h2 id="nest-form-title">${recipe.id ? 'Edit recipe' : 'Add a recipe'}</h2><p>Recipes are public by default. Clear the sharing checkbox to keep a recipe private.</p>
        <details><summary>Read a recipe photo</summary><p>Choose a photo or take one with your camera. Review the result carefully: text recognition can make mistakes.</p><label>Choose a photo <input id="nest-photo-file" type="file" accept="image/jpeg,image/png,image/webp"></label><label>Or take a photo <input id="nest-photo-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label><button type="button" id="nest-photo-device">Read on this device (free)</button><p>Your photo stays on this device. The first use downloads the reader; printed text works best.</p><details><summary>Advanced: cloud vision (limited)</summary><p>For difficult or handwritten recipes, send the photo to Cloudflare for reading. Limited to five attempts per UTC day across this site; account-wide AI usage may incur charges on a paid plan.</p><button type="button" id="nest-photo-cloud">Read with cloud vision</button></details><p id="nest-photo-status" role="status"></p><label>Recognised text for review <textarea id="nest-photo-text" rows="6"></textarea></label><button type="button" id="nest-photo-apply">Apply edited text to recipe</button></details>
        <details><summary>Import from a recipe website</summary><p>Supports RecipeTin Eats, Sally's Baking Addiction, Life Love and Sugar, Feeling Foodish, BBC Good Food, Jamie Oliver, and Budget Bytes. Some sites may refuse automated requests.</p><label>Recipe website URL <input id="nest-url" type="url" placeholder="https://..."></label><button type="button" id="nest-url-button">Import from URL</button><p id="nest-url-status" role="status"></p></details>
        <details><summary>Capture a recipe from an open page</summary><p>Use the optional desktop Chrome or Edge extension to copy structured recipe details from a page you can access. Then paste the result into JSON import below and review it before saving.</p><p><a href="https://github.com/CalumIlott/raven-and-llama#capture-a-recipe-from-an-open-page" target="_blank" rel="noopener noreferrer">Extension installation instructions</a></p></details>
        <details><summary>Import recipe JSON or an AI transcription</summary><p>Paste a Recipe JSON-LD object from a website, or ask an AI agent to transcribe a photo into JSON with title, category, ingredients, instructions, servings, time, notes and sourceUrl. Review all fields before saving. Include the original page URL below when available.</p><label>Recipe JSON<textarea id="nest-import" rows="5"></textarea></label><button type="button" id="nest-import-button">Fill form from JSON</button><p id="nest-import-status" role="status"></p></details>
        <form id="nest-form"><label>Recipe name <input name="title" required maxlength="120" value="${esc(recipe.title)}"></label><label>Category <input name="category" maxlength="80" value="${esc(recipe.category)}" placeholder="e.g. Dinner, baking"></label><div class="nest-form-row"><label>Servings <input name="servings" maxlength="80" value="${esc(recipe.servings)}"></label><label>Cooking time <input name="time" maxlength="80" value="${esc(recipe.time)}"></label></div><label>Ingredients <span>One per line</span><textarea name="ingredients" required maxlength="12000" rows="6">${esc(recipe.ingredients)}</textarea></label><label>Method <span>One step per line</span><textarea name="instructions" required maxlength="20000" rows="7">${esc(recipe.instructions)}</textarea></label><label>Notes for individual lines <span>One per line: ingredients or instructions | exact recipe line | note</span><textarea name="lineNotes" rows="3">${esc((recipe.lineNotes || []).map(entry => `${entry.section} | ${entry.line} | ${entry.note}`).join('\n'))}</textarea></label><label>Notes <textarea name="notes" maxlength="4000" rows="3">${esc(recipe.notes)}</textarea></label><label>Tags <span>Comma-separated</span><input name="tags" value="${esc((recipe.tags || []).join(','))}"></label><label>Sources <span>One per line: label | URL (URL optional)</span><textarea name="sources" rows="3">${esc((recipe.sources || (recipe.sourceUrl ? [{ label: '', url: recipe.sourceUrl }] : [])).map(source => `${source.label} | ${source.url}`).join('\n'))}</textarea></label><label>Original recipe link <input name="sourceUrl" type="url" maxlength="2048" value="${esc(recipe.sourceUrl)}" placeholder="https://…"></label><label>Photo <input name="photoFile" type="file" accept="image/jpeg,image/png,image/webp"></label>${recipe.photo ? '<label><input type="checkbox" name="removePhoto"> Remove current photo</label>' : ''}<label><input type="checkbox" name="public" ${recipe.public ? 'checked' : ''}> Share this recipe publicly</label><p id="nest-error" role="alert"></p><div class="nest-actions"><button class="nest-primary" type="submit">Save recipe</button><button class="nest-cancel" type="button">Cancel</button></div></form></section>`;
      const form = panel.querySelector('#nest-form');
      const close = () => { panel.innerHTML = ''; };
      panel.querySelector('.nest-close').onclick = close; panel.querySelector('.nest-cancel').onclick = close;
      const photoStatus = panel.querySelector('#nest-photo-status');
      const selectedPhoto = () => panel.querySelector('#nest-photo-camera').files[0] || panel.querySelector('#nest-photo-file').files[0];
      for (const input of [panel.querySelector('#nest-photo-file'), panel.querySelector('#nest-photo-camera')]) input.addEventListener('change', () => { const other = input.id === 'nest-photo-file' ? panel.querySelector('#nest-photo-camera') : panel.querySelector('#nest-photo-file'); other.value = ''; });
      const applyPhotoRecipe = recipe => { for (const key of ['title','ingredients','instructions','servings','time','notes']) form.elements[key].value = recipe[key] || ''; };
      panel.querySelector('#nest-photo-device').onclick = async event => {
        const button = event.currentTarget; button.disabled = true; photoStatus.textContent = 'Reading on this device...';
        try {
          const result = await window.RecipePhoto.readOnDevice(selectedPhoto(), progress => { if (progress.status === 'recognizing text') photoStatus.textContent = `Reading on this device: ${Math.round(progress.progress * 100)}%`; });
          panel.querySelector('#nest-photo-text').value = result.text; applyPhotoRecipe(result.recipe);
          photoStatus.textContent = 'Read on this device. Check the text and every recipe field before saving.';
        } catch (error) { photoStatus.textContent = error.message || 'Could not read this photo on this device.'; } finally { button.disabled = false; }
      };
      panel.querySelector('#nest-photo-apply').onclick = () => { applyPhotoRecipe(window.RecipePhoto.parseRecipeText(panel.querySelector('#nest-photo-text').value)); photoStatus.textContent = 'Applied edited text. Review all fields before saving.'; };
      panel.querySelector('#nest-photo-cloud').onclick = async event => {
        const button = event.currentTarget; button.disabled = true; photoStatus.textContent = 'Sending the photo to Cloudflare for reading...';
        try {
          const image = await photoForVision(selectedPhoto());
          const result = await api('/api/recipes/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) });
          applyPhotoRecipe(result.recipe); photoStatus.textContent = 'Cloud reading complete. Check every recipe field before saving.';
        } catch (error) { photoStatus.textContent = error.message || 'Cloud photo reading failed.'; } finally { button.disabled = false; }
      };
      panel.querySelector('#nest-url-button').onclick = async event => {
        const status = panel.querySelector('#nest-url-status'), button = event.currentTarget;
        button.disabled = true; status.textContent = 'Reading recipe...';
        try {
          const result = await api('/api/recipes/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: panel.querySelector('#nest-url').value }) });
          const imported = importedRecipe(result.recipe); imported.sourceUrl = result.sourceUrl;
          const previousSource = form.elements.sourceUrl.value.trim();
          if (previousSource && !form.elements.sources.value.split('\n').some(line => line.split('|').pop().trim() === previousSource)) form.elements.sources.value += `${form.elements.sources.value.trim() ? '\n' : ''} | ${previousSource}`;
          for (const key of ['title','category','ingredients','instructions','notes','servings','time','sourceUrl']) form.elements[key].value = imported[key];
          const sourceEntry = ` | ${result.sourceUrl}`;
          if (!form.elements.sources.value.split('\n').some(line => line.trim() === sourceEntry.trim())) form.elements.sources.value += `${form.elements.sources.value.trim() ? '\n' : ''}${sourceEntry}`;
          status.textContent = 'Imported. Review the fields before saving.';
        } catch (error) { status.textContent = `${error.message} You can use JSON import instead.`; } finally { button.disabled = false; }
      };
      panel.querySelector('#nest-import-button').onclick = () => { try { const imported = importedRecipe(JSON.parse(panel.querySelector('#nest-import').value)); for (const key of ['title','category','ingredients','instructions','notes','servings','time','sourceUrl']) form.elements[key].value = imported[key]; panel.querySelector('#nest-import-status').textContent = 'Imported. Review the fields before saving.'; } catch (error) { panel.querySelector('#nest-import-status').textContent = `Could not import: ${error.message}`; } };
      form.addEventListener('submit', async event => { event.preventDefault(); const button = form.querySelector('[type="submit"]'); button.disabled = true; try { const data = {}; for (const key of ['title','category','ingredients','instructions','notes','servings','time','sourceUrl']) data[key] = form.elements[key].value; data.tags = form.elements.tags.value.split(',').map(tag => tag.trim()).filter(Boolean); data.sources = form.elements.sources.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => { const separator = line.indexOf('|'); return separator < 0 ? { label: line, url: '' } : { label: line.slice(0, separator).trim(), url: line.slice(separator + 1).trim() }; }); data.lineNotes = form.elements.lineNotes.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => { const first = line.indexOf('|'), second = line.indexOf('|', first + 1); if (first < 0 || second < 0) throw new Error('Use section | exact recipe line | note for each line note.'); return { section: line.slice(0, first).trim().toLowerCase(), line: line.slice(first + 1, second).trim(), note: line.slice(second + 1).trim() }; }); data.public = form.elements.public.checked; data.photo = form.elements.photoFile.files[0] ? await photoData(form.elements.photoFile.files[0]) : (form.elements.removePhoto?.checked ? '' : recipe.photo || ''); await api(recipe.id ? `/api/recipes/${recipe.id}` : '/api/recipes', { method: recipe.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); await this.showRecipeHub(); } catch (error) { panel.querySelector('#nest-error').textContent = error.message; button.disabled = false; } });
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); form.elements.title.focus();
    }
  });
})();
