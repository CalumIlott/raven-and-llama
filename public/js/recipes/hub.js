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
    return { ...empty(), title: data.title || data.name || '', category: lines(data.category || data.recipeCategory), ingredients: lines(data.ingredients || data.recipeIngredient), instructions: steps(data.instructions || data.recipeInstructions), notes: data.notes || '', servings: lines(data.servings || data.recipeYield), time: data.time || data.totalTime || '', prepMinutes: String(RecipeTime.minutes(data.prepMinutes ?? data.prepTime) ?? ''), cookMinutes: String(RecipeTime.minutes(data.cookMinutes ?? data.cookTime) ?? ''), totalMinutes: String(RecipeTime.minutes(data.totalMinutes ?? data.totalTime ?? data.time) ?? ''), sourceUrl: data.sourceUrl || data.url || '' };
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
        <header class="nest-hero"><img src="assets/nest-kitchen-new.png" alt=""><div><p class="nest-eyebrow">Raven &amp; Llama</p><h1>The Nest Kitchen</h1><p>All the recipes you love, together in one cosy place.</p></div></header>
        <div class="nest-toolbar"><div><h2>Recipe collection</h2><p>Search by name, category or ingredient.</p></div>${signedIn ? '<button type="button" class="nest-primary" id="nest-add">+ Add a recipe</button>' : '<button type="button" data-action="account-open" class="nest-primary">Sign in to add recipes</button>'}</div>
        ${signedIn ? '<button type="button" id="nest-meal-plans">Meal plans</button>' : ''}
        ${signedIn ? '<button type="button" id="nest-family">Family sharing</button>' : (new URLSearchParams(location.hash.slice(1)).has('family-invite') ? '<p>Sign in to accept your family invitation.</p>' : '')}
        <label class="nest-search">Search recipes <input type="search" id="nest-search" placeholder="Try pasta, tomato or dinner"></label>
        <div class="nest-filters"><label>Category <select id="nest-filter-category"><option value="">All categories</option></select></label><label>Tag <select id="nest-filter-tag"><option value="">All tags</option></select></label>${signedIn ? '<label><input type="checkbox" id="nest-filter-favourites"> Favourites only</label>' : ''}</div>
        <div class="nest-form-row"><label>Maximum cooking time (minutes) <input type="number" id="nest-max-cook" min="0" max="10080" step="1" placeholder="Any"></label><label>Maximum total time (minutes) <input type="number" id="nest-max-total" min="0" max="10080" step="1" placeholder="Any"></label></div>
        <div id="nest-results" class="nest-grid" aria-live="polite"></div><div id="nest-panel"></div>
      </div>`;
      const results = main.querySelector('#nest-results');
      const categoryFilter = main.querySelector('#nest-filter-category'), tagFilter = main.querySelector('#nest-filter-tag'), favouritesFilter = main.querySelector('#nest-filter-favourites');
      const addOptions = (select, values) => { for (const value of [...new Set(values.filter(Boolean))].sort((a,b) => a.localeCompare(b))) { const option = document.createElement('option'); option.value = value; option.textContent = value; select.appendChild(option); } };
      addOptions(categoryFilter, this.nestRecipes.map(recipe => recipe.category));
      addOptions(tagFilter, this.nestRecipes.flatMap(recipe => recipe.tags || []));
      const renderResults = () => {
        const terms = main.querySelector('#nest-search').value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
        const matches = this.nestRecipes.filter(r => { const haystack = `${r.title} ${r.category} ${r.ingredients} ${(r.tags || []).join(" ")}`.toLocaleLowerCase(); const maxCook = main.querySelector('#nest-max-cook').value, maxTotal = main.querySelector('#nest-max-total').value; const cook = RecipeTime.minutes(r.cookMinutes), total = RecipeTime.total(r); return terms.every(term => haystack.includes(term)) && (!categoryFilter.value || r.category === categoryFilter.value) && (!tagFilter.value || (r.tags || []).includes(tagFilter.value)) && (!favouritesFilter?.checked || r.favourite) && (maxCook === '' || cook !== null && cook <= Number(maxCook)) && (maxTotal === '' || total !== null && total <= Number(maxTotal)); });
        results.innerHTML = matches.length ? matches.map(r => `<button type="button" class="nest-card" data-recipe-id="${esc(r.id)}">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : '<span class="nest-card-placeholder" aria-hidden="true">🍲</span>'}<span class="nest-card-body"><small>${esc(r.category || 'Recipe')} · ${r.public ? 'Public' : r.visibility === 'family' ? 'Family' : 'Private'}</small><strong>${esc(r.title)}</strong><span>By ${esc(r.author)}${RecipeTime.total(r) !== null ? ` · ${esc(RecipeTime.format(RecipeTime.total(r)))}` : r.time ? ` · ${esc(r.time)}` : ''}</span></span></button>`).join('') : '<p>No recipes found. Try another search or add a favourite.</p>';
      };
      for (const selector of ['#nest-search','#nest-max-cook','#nest-max-total']) main.querySelector(selector).addEventListener('input', renderResults);
      for (const filter of [categoryFilter, tagFilter, favouritesFilter]) filter?.addEventListener('change', renderResults);
      main.querySelector('#nest-add')?.addEventListener('click', () => this.renderRecipeForm());
      main.querySelector('#nest-meal-plans')?.addEventListener('click', () => this.showMealPlans());
      main.querySelector('#nest-family')?.addEventListener('click', () => this.showRecipeFamily());
      if (signedIn && new URLSearchParams(location.hash.slice(1)).has('family-invite')) this.showRecipeFamily();
      results.addEventListener('click', event => { const button = event.target.closest('[data-recipe-id]'); if (button) this.renderRecipeDetail(this.nestRecipes.find(r => r.id === button.dataset.recipeId)); });
      renderResults();
    },
    renderRecipeDetail(recipe) {
      if (!recipe) return;
      const panel = document.getElementById('nest-panel');
      const familyId = recipe.primaryRecipeId || recipe.id;
      const family = this.nestRecipes.filter(item => item.id === familyId || item.primaryRecipeId === familyId);
      panel.innerHTML = `<article class="nest-panel nest-detail" aria-labelledby="nest-detail-title">
        <div class="nest-detail-heading"><div><p class="nest-eyebrow">${esc(recipe.category || 'Recipe')} · ${recipe.public ? 'Public' : recipe.visibility === 'family' ? 'Family' : 'Private'}</p><h2 id="nest-detail-title" tabindex="-1">${esc(recipe.title)}</h2><p class="nest-detail-byline">Added by ${esc(recipe.author)}</p></div><button type="button" class="nest-close">Close</button></div>
        <p class="nest-detail-meta">${recipe.servings ? ` <span>Serves ${esc(recipe.servings)}</span>` : ''}${RecipeTime.total(recipe) !== null ? ` <span>Total ${esc(RecipeTime.format(RecipeTime.total(recipe)))}</span>` : recipe.time ? ` <span>${esc(recipe.time)}</span>` : ''}${RecipeTime.minutes(recipe.prepMinutes) !== null ? ` <span>Prep ${esc(RecipeTime.format(recipe.prepMinutes))}</span>` : ''}${RecipeTime.minutes(recipe.cookMinutes) !== null ? ` <span>Cook ${esc(RecipeTime.format(recipe.cookMinutes))}</span>` : ''}${recipe.time && RecipeTime.minutes(recipe.time) === null && RecipeTime.total(recipe) !== null ? ` <span>${esc(recipe.time)}</span>` : ''}</p>
        <div class="nest-actions nest-detail-actions"><button type="button" class="nest-primary nest-cook">Start cooking</button>${ProfileManager.isAuthenticated() ? `<button type="button" class="nest-favourite" aria-pressed="${recipe.favourite ? 'true' : 'false'}">${recipe.favourite ? '★ Remove from favourites' : '☆ Add to favourites'}</button>` : ''}</div><p class="nest-favourite-status" role="status"></p>
        ${recipe.photo ? `<img class="nest-detail-photo" src="${esc(recipe.photo)}" alt="">` : ''}
        <div class="nest-detail-recipe"><section aria-labelledby="nest-ingredients-title"><h3 id="nest-ingredients-title">Ingredients</h3><ul class="nest-detail-ingredients">${recipeLines(recipe.ingredients, 'ingredients', recipe.lineNotes)}</ul></section><section aria-labelledby="nest-method-title"><h3 id="nest-method-title">Method</h3><ol class="nest-detail-method">${recipeLines(recipe.instructions, 'instructions', recipe.lineNotes)}</ol></section></div>
        ${recipe.notes ? `<section class="nest-detail-section"><h3>Notes</h3><p class="nest-pre">${esc(recipe.notes)}</p></section>` : ''}
        ${family.length > 1 ? `<section class="nest-detail-section"><h3>Recipe family</h3><p>Each version keeps its own ingredients, notes and sources.</p><div class="nest-actions">${family.map(item => `<button type="button" data-family-id="${esc(item.id)}">${item.id === familyId ? 'Primary' : 'Variant'}: ${esc(item.title)}</button>`).join('')}</div></section>` : ''}
        ${(recipe.tags || []).length || (recipe.sources || []).length || recipe.sourceUrl ? `<section class="nest-detail-section nest-detail-references">${(recipe.tags || []).length ? `<p><strong>Tags:</strong> ${esc(recipe.tags.join(', '))}</p>` : ''}${(recipe.sources || []).length || recipe.sourceUrl ? `<h3>Sources</h3><ul>${(recipe.sources || []).map(source => `<li>${source.url ? `<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label || source.url)}</a>` : esc(source.label)}</li>`).join('')}</ul>${recipe.sourceUrl ? `<p><a href="${esc(recipe.sourceUrl)}" target="_blank" rel="noopener noreferrer">View original recipe ↗</a></p>` : ''}` : ''}</section>` : ''}
        ${recipe.mine ? '<section class="nest-detail-section"><h3>Manage recipe</h3><div class="nest-actions"><button type="button" class="nest-edit">Edit recipe</button><button type="button" class="nest-make-primary">Create customised primary</button><button type="button" class="nest-delete">Delete recipe</button></div></section>' : ''}
      </article>`;
      panel.querySelector('.nest-close').onclick = () => { panel.innerHTML = ''; [...document.querySelectorAll('[data-recipe-id]')].find(button => button.dataset.recipeId === recipe.id)?.focus(); };
      panel.querySelector('.nest-cook').onclick = () => this.renderRecipeCooking(recipe);
      panel.querySelector('.nest-favourite')?.addEventListener('click', async event => { const button = event.currentTarget; button.disabled = true; try { const result = await api('/api/recipes/' + recipe.id + '/favourite', { method: recipe.favourite ? 'DELETE' : 'PUT' }); recipe.favourite = result.favourite; button.setAttribute('aria-pressed', String(recipe.favourite)); button.textContent = recipe.favourite ? '★ Remove from favourites' : '☆ Add to favourites'; panel.querySelector('.nest-favourite-status').textContent = recipe.favourite ? 'Added to favourites.' : 'Removed from favourites.'; document.getElementById('nest-search')?.dispatchEvent(new Event('input')); } catch (error) { panel.querySelector('.nest-favourite-status').textContent = error.message; } finally { button.disabled = false; } });
      for (const button of panel.querySelectorAll('[data-family-id]')) button.onclick = () => this.renderRecipeDetail(this.nestRecipes.find(item => item.id === button.dataset.familyId));
      panel.querySelector('.nest-make-primary')?.addEventListener('click', async () => { try { const { recipe: primary } = await api(`/api/recipes/${recipe.id}/create-primary`, { method:'POST' }); await this.showRecipeHub(); this.renderRecipeForm(primary); } catch (error) { alert(error.message); } });
      panel.querySelector('.nest-edit')?.addEventListener('click', () => this.renderRecipeForm(recipe));
      panel.querySelector('.nest-delete')?.addEventListener('click', async () => { if (!confirm('Delete this recipe?')) return; try { await api(`/api/recipes/${recipe.id}`, { method: 'DELETE' }); await this.showRecipeHub(); } catch (error) { alert(error.message); } });
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      panel.querySelector('#nest-detail-title').focus({ preventScroll: true });
    },
    renderRecipeCooking(recipe) {
      const panel = document.getElementById('nest-panel');
      const ingredients = recipe.ingredients.split('\n').filter(line => line.trim()), steps = recipe.instructions.split('\n').filter(line => line.trim());
      panel.innerHTML = '<section class="nest-panel nest-cooking" aria-labelledby="nest-cooking-title"><button type="button" class="nest-cooking-back">← Back to recipe</button><h2 id="nest-cooking-title">Cooking: ' + esc(recipe.title) + '</h2><h3>Ingredients</h3><ul class="nest-cooking-ingredients">' + ingredients.map(line => { const note = (recipe.lineNotes || []).find(entry => entry.section === 'ingredients' && entry.line === line.trim()); return '<li><label><input type="checkbox"> ' + esc(line) + '</label>' + (note ? '<p>Note: ' + esc(note.note) + '</p>' : '') + '</li>'; }).join('') + '</ul><h3>Method</h3><div id="nest-cooking-step" aria-live="polite"></div><div class="nest-actions"><button type="button" id="nest-step-back">Previous step</button><button type="button" id="nest-step-next" class="nest-primary">Next step</button></div><button type="button" id="nest-keep-awake">Keep screen awake</button><p id="nest-awake-status" role="status"></p></section>';
      const section = panel.querySelector('.nest-cooking'); let index = 0, wakeLock = null, disposed = false;
      const back = section.querySelector('#nest-step-back'), next = section.querySelector('#nest-step-next');
      const renderStep = () => { const line = steps[index] || ''; const note = (recipe.lineNotes || []).find(entry => entry.section === 'instructions' && entry.line === line.trim()); section.querySelector('#nest-cooking-step').innerHTML = '<p>Step ' + (index + 1) + ' of ' + steps.length + '</p><p class="nest-cooking-step-text">' + esc(line) + '</p>' + (note ? '<p>Note: ' + esc(note.note) + '</p>' : ''); back.disabled = index === 0; next.disabled = index >= steps.length - 1; };
      back.onclick = () => { if (index > 0) { index--; renderStep(); } }; next.onclick = () => { if (index < steps.length - 1) { index++; renderStep(); } };
      const awakeButton = section.querySelector('#nest-keep-awake'), awakeStatus = section.querySelector('#nest-awake-status');
      awakeButton.onclick = async () => { try { if (wakeLock) { await wakeLock.release(); wakeLock = null; awakeButton.textContent = 'Keep screen awake'; awakeStatus.textContent = 'Screen can sleep normally.'; return; } if (!navigator.wakeLock) throw new Error('Keeping the screen awake is unavailable in this browser.'); const lock = await navigator.wakeLock.request('screen'); if (disposed) { await lock.release(); return; } wakeLock = lock; awakeButton.textContent = 'Allow screen to sleep'; awakeStatus.textContent = 'Screen will stay awake while this page is visible.'; lock.addEventListener('release', () => { if (wakeLock === lock) { wakeLock = null; awakeButton.textContent = 'Keep screen awake'; awakeStatus.textContent = 'Screen can sleep normally.'; } }); } catch (error) { awakeStatus.textContent = error.message || 'Could not keep the screen awake.'; } };
      const observer = new MutationObserver(() => { if (!section.isConnected) { disposed = true; observer.disconnect(); if (wakeLock) wakeLock.release().catch(() => {}); } }); observer.observe(document.body, { childList: true, subtree: true });
      section.querySelector('.nest-cooking-back').onclick = () => this.renderRecipeDetail(recipe);
      renderStep(); section.scrollIntoView({ behavior: 'smooth', block: 'start' }); section.querySelector('.nest-cooking-back').focus();
    },
    renderRecipeForm(recipe = empty(), importedDraft = null) {
      const panel = document.getElementById('nest-panel');
      panel.innerHTML = `<section class="nest-panel" aria-labelledby="nest-form-title"><button type="button" class="nest-close">Close</button><h2 id="nest-form-title">${recipe.id ? 'Edit recipe' : 'Add a recipe'}</h2><p>Recipes are public by default. Clear the sharing checkbox to keep a recipe private.</p>
        <div class="nest-import-picker"><h3>Import a recipe (optional)</h3><p>Choose a source, review the result, then save your recipe.</p><label for="nest-import-method">Import method</label><select id="nest-import-method"><option value="">Enter manually</option><option value="photo">Photo or camera</option><option value="url">Recipe website</option><option value="json">Recipe JSON</option><option value="batch">Batch JSON</option><option value="capture">Browser extension</option></select></div>
        <details class="nest-photo-import" data-import-method="photo" hidden><summary>Read a recipe photo</summary>
          <p>Choose or take a photo, adjust it if needed, then read it on this device for free.</p>
          <div class="nest-photo-pickers"><label>Choose a photo <input id="nest-photo-file" type="file" accept="image/*"></label><label>Or take a photo <input id="nest-photo-camera" type="file" accept="image/*" capture="environment"></label></div>
          <div class="nest-photo-comparison"><div id="nest-photo-prepare" hidden><img id="nest-photo-image" alt="Prepared recipe photo"><div class="nest-actions"><button type="button" id="nest-photo-rotate-left">Rotate left</button><button type="button" id="nest-photo-rotate-right">Rotate right</button></div><details><summary>Crop photo edges</summary><p>Remove a percentage from each edge, then check the preview.</p><div class="nest-photo-crop"><label>Left % <input type="number" id="nest-crop-left" min="0" max="45" step="5" value="0"></label><label>Right % <input type="number" id="nest-crop-right" min="0" max="45" step="5" value="0"></label><label>Top % <input type="number" id="nest-crop-top" min="0" max="45" step="5" value="0"></label><label>Bottom % <input type="number" id="nest-crop-bottom" min="0" max="45" step="5" value="0"></label></div></details></div>
          <details open id="nest-photo-review" hidden><summary>Review or edit recognised text</summary><p>Edit the text here, then apply it to the recipe below.</p><label>Recognised text <textarea id="nest-photo-text" rows="6"></textarea></label><button type="button" id="nest-photo-apply">Apply edited text to recipe</button></details>
          </div>
          <p class="nest-photo-hint">Your photo stays on this device. Clear printed text works best. The reader downloads the first time.</p>
          <p id="nest-photo-status" class="nest-photo-status" role="status" aria-live="polite">Choose an image under 25 MB to begin. Your browser must support its format.</p>
          <button type="button" class="nest-primary" id="nest-photo-device" disabled>Read photo on this device (free)</button>
          <details class="nest-photo-advanced"><summary>Advanced: cloud vision (limited)</summary><p>For difficult or handwritten recipes, send the selected photo to Cloudflare. Limited to five attempts per UTC day across this site; account-wide AI usage may incur charges on a paid plan.</p><button type="button" id="nest-photo-cloud" disabled>Read with cloud vision</button></details>
        </details>
        <details data-import-method="url" hidden><summary>Import from a recipe website</summary><p>Supports RecipeTin Eats, Sally's Baking Addiction, Life Love and Sugar, Feeling Foodish, BBC Good Food, Jamie Oliver, and Budget Bytes. Some sites may refuse automated requests.</p><label>Recipe website URL <input id="nest-url" type="url" placeholder="https://..."></label><button type="button" id="nest-url-button">Import from URL</button><p id="nest-url-status" role="status"></p></details>
        <details data-import-method="capture" hidden><summary>Capture a recipe from an open page</summary><p>Use the optional desktop Chrome or Edge extension to copy structured recipe details from a page you can access. Then paste the result into JSON import below and review it before saving.</p><p><a href="https://github.com/CalumIlott/raven-and-llama#capture-a-recipe-from-an-open-page" target="_blank" rel="noopener noreferrer">Extension installation instructions</a></p></details>
        <details data-import-method="json" hidden><summary>Import recipe JSON or an AI transcription</summary><p>Paste a Recipe JSON-LD object from a website, or ask an AI agent to transcribe a photo into JSON with title, category, ingredients, instructions, servings, time, notes and sourceUrl. Review all fields before saving. Include the original page URL below when available.</p><label>Recipe JSON<textarea id="nest-import" rows="5"></textarea></label><button type="button" id="nest-import-button">Fill form from JSON</button><p id="nest-import-status" role="status"></p></details>
        <details data-import-method="batch" hidden><summary>Import a batch of recipes</summary><p>Paste a JSON array of recipes. Review and save each one individually; nothing is saved automatically.</p><label>Recipe batch JSON <textarea id="nest-batch-json" rows="6" placeholder='[{"title":"Recipe name","ingredients":"...","instructions":"..."}]'></textarea></label><button type="button" id="nest-batch-load">Review batch</button><p id="nest-batch-status" role="status"></p><div id="nest-batch-summary"></div><p id="nest-batch-report" role="status"></p><div id="nest-batch-review"></div></details>
        <section id="nest-import-preview" hidden aria-labelledby="nest-preview-title"><h3 id="nest-preview-title">Review imported fields</h3><p>Select the fields to apply. Existing fields are left unchecked so you can keep your changes.</p><div id="nest-preview-fields"></div><button type="button" id="nest-preview-apply" class="nest-primary">Apply selected fields</button><button type="button" id="nest-preview-cancel">Discard import</button></section>
        <form id="nest-form"><label>Recipe name <input name="title" required maxlength="120" value="${esc(recipe.title)}"></label><label>Category <input name="category" maxlength="80" value="${esc(recipe.category)}" placeholder="e.g. Dinner, baking"></label><div class="nest-form-row"><label>Servings <input name="servings" maxlength="80" value="${esc(recipe.servings)}"></label><label>Other time details <input name="time" maxlength="80" value="${esc(RecipeTime.minutes(recipe.time) === null ? recipe.time : '')}" placeholder="e.g. Chill overnight"></label><label>Prep time (minutes) <input name="prepMinutes" type="number" min="0" max="10080" step="1" value="${esc(recipe.prepMinutes ?? '')}"></label><label>Cook time (minutes) <input name="cookMinutes" type="number" min="0" max="10080" step="1" value="${esc(recipe.cookMinutes ?? '')}"></label><label>Total time (minutes) <input name="totalMinutes" type="number" min="0" max="10080" step="1" value="${esc(RecipeTime.total(recipe) ?? '')}"></label></div><label>Ingredients <span>One per line</span><textarea name="ingredients" required maxlength="12000" rows="6">${esc(recipe.ingredients)}</textarea></label><label>Method <span>One step per line</span><textarea name="instructions" required maxlength="20000" rows="7">${esc(recipe.instructions)}</textarea></label><label>Notes for individual lines <span>One per line: ingredients or instructions | exact recipe line | note</span><textarea name="lineNotes" rows="3">${esc((recipe.lineNotes || []).map(entry => `${entry.section} | ${entry.line} | ${entry.note}`).join('\n'))}</textarea></label><label>Notes <textarea name="notes" maxlength="20000" rows="3">${esc(recipe.notes)}</textarea></label><label>Tags <span>Comma-separated</span><input name="tags" value="${esc((recipe.tags || []).join(','))}"></label><label>Sources <span>One per line: label | URL (URL optional)</span><textarea name="sources" rows="3">${esc((recipe.sources || (recipe.sourceUrl ? [{ label: '', url: recipe.sourceUrl }] : [])).map(source => `${source.label} | ${source.url}`).join('\n'))}</textarea></label><label>Primary recipe (optional) <select name="primaryRecipeId"><option value="">This is a primary recipe</option>${this.nestRecipes.filter(item => item.mine && !item.primaryRecipeId && item.id !== recipe.id).map(item => `<option value="${esc(item.id)}" ${item.id === recipe.primaryRecipeId ? 'selected' : ''}>${esc(item.title)}</option>`).join('')}</select></label><label>Original recipe link <input name="sourceUrl" type="url" maxlength="2048" value="${esc(recipe.sourceUrl)}" placeholder="https://…"></label><label>Photo <input name="photoFile" type="file" accept="image/jpeg,image/png,image/webp"></label>${recipe.photo ? '<label><input type="checkbox" name="removePhoto"> Remove current photo</label>' : ''}<label><input type="checkbox" name="public" ${recipe.public ? 'checked' : ''}> Share this recipe publicly</label><label><input type="checkbox" name="familyOnly" ${recipe.visibility === 'family' ? 'checked' : ''}> Share privately with family</label><div id="nest-duplicate-choice" hidden></div><p id="nest-error" role="alert"></p><div class="nest-actions"><button class="nest-primary" type="submit">Save recipe</button><button class="nest-cancel" type="button">Cancel</button></div></form></section>`;
      const form = panel.querySelector('#nest-form');
      const importMethod = panel.querySelector('#nest-import-method');
      importMethod.addEventListener('change', () => {
        for (const section of panel.querySelectorAll('[data-import-method]')) { const active = section.dataset.importMethod === importMethod.value; section.hidden = !active; if (active) section.open = true; }
      });
      // Drafts stay in this browser tab and are scoped to the signed-in account and recipe.
      const draftKey = 'nest-recipe-draft:' + ProfileManager.account.id + ':' + (recipe.id || 'new');
      const draftNames = ['title','category','ingredients','instructions','lineNotes','notes','tags','sources','sourceUrl','public','familyOnly','removePhoto','servings','time','primaryRecipeId','prepMinutes','cookMinutes','totalMinutes'];
      const draftNotice = document.createElement('p'); draftNotice.setAttribute('role', 'status');
      const discard = document.createElement('button'); discard.type = 'button'; discard.textContent = 'Discard recovered draft'; discard.hidden = true;
      form.before(draftNotice, discard);
      const saveDraft = () => { try { const values = {}; for (const name of draftNames) { const field = form.elements[name]; if (field) values[name] = field.type === 'checkbox' ? field.checked : field.value; } sessionStorage.setItem(draftKey, JSON.stringify(values)); draftNotice.textContent = 'Draft kept in this browser tab until saved or discarded. Re-select any photo after leaving.'; discard.hidden = false; } catch { draftNotice.textContent = 'Draft recovery is unavailable in this browser. Save before leaving.'; } };
      try { const stored = sessionStorage.getItem(draftKey); if (stored) { const values = JSON.parse(stored); for (const name of draftNames) { const field = form.elements[name]; if (field && Object.hasOwn(values, name)) { if (field.type === 'checkbox') field.checked = !!values[name]; else if (typeof values[name] === 'string') field.value = values[name]; } } draftNotice.textContent = 'Recovered an unsaved draft from this browser tab. Re-select any photo.'; discard.hidden = false; } } catch { draftNotice.textContent = 'Could not recover this draft.'; }
      discard.onclick = () => { try { sessionStorage.removeItem(draftKey); } catch {} this.renderRecipeForm(recipe); };
      form.addEventListener('input', saveDraft); form.addEventListener('change', saveDraft);
      form.elements.public.addEventListener('change', () => { if (form.elements.public.checked) form.elements.familyOnly.checked = false; saveDraft(); });
      form.elements.familyOnly.addEventListener('change', () => { if (form.elements.familyOnly.checked) form.elements.public.checked = false; saveDraft(); });
      const close = () => { panel.innerHTML = ''; };
      panel.querySelector('.nest-close').onclick = close; panel.querySelector('.nest-cancel').onclick = close;
      const photoStatus = panel.querySelector('#nest-photo-status');
      const photoInputs = [panel.querySelector('#nest-photo-file'), panel.querySelector('#nest-photo-camera')];
      const deviceButton = panel.querySelector('#nest-photo-device'), cloudButton = panel.querySelector('#nest-photo-cloud');
      const selectedPhoto = () => photoInputs.find(input => input.files.length)?.files[0];
      let preparedPhoto = null, photoUrl = '', rotation = 0;
      const prepareSection = panel.querySelector('#nest-photo-prepare'), photoImage = panel.querySelector('#nest-photo-image');
      const cropInputs = ['left','right','top','bottom'].map(side => panel.querySelector('#nest-crop-' + side));
      const prepareSelected = async () => {
        const file = selectedPhoto(); if (!file) return; preparedPhoto = null; setPhotoBusy(true); photoStatus.textContent = 'Preparing photo…';
        try {
          const crop = Object.fromEntries(cropInputs.map(input => [input.id.slice(10), input.value]));
          preparedPhoto = await window.RecipePhoto.prepareImage(file, rotation, crop);
          if (!photoImage.isConnected) return;
          if (photoUrl) URL.revokeObjectURL(photoUrl); photoUrl = URL.createObjectURL(preparedPhoto); photoImage.src = photoUrl;
          panel.querySelector('#nest-photo-review').hidden = true; panel.querySelector('#nest-preview-cancel').click();
          prepareSection.hidden = false; photoStatus.textContent = 'Photo ready. Adjust it if needed, then choose Read photo on this device.';
        } catch (error) { photoStatus.textContent = error.message || 'Could not prepare this photo.'; }
        finally { setPhotoBusy(false); }
      };
      panel.querySelector('#nest-photo-rotate-left').onclick = () => { rotation--; prepareSelected(); };
      panel.querySelector('#nest-photo-rotate-right').onclick = () => { rotation++; prepareSelected(); };
      for (const input of cropInputs) input.addEventListener('change', prepareSelected);
      const photoObserver = new MutationObserver(() => { if (!photoImage.isConnected) { photoObserver.disconnect(); if (photoUrl) URL.revokeObjectURL(photoUrl); } }); photoObserver.observe(document.body, { childList: true, subtree: true });
      const setPhotoBusy = busy => {
        for (const input of [...photoInputs, ...cropInputs, panel.querySelector('#nest-photo-rotate-left'), panel.querySelector('#nest-photo-rotate-right')]) input.disabled = busy;
        deviceButton.disabled = busy || !preparedPhoto; cloudButton.disabled = busy || !preparedPhoto;
      };
      const preview = panel.querySelector('#nest-import-preview'); let pendingImport = null;
      const fieldLabels = { title: 'Recipe name', category: 'Category', ingredients: 'Ingredients', instructions: 'Method', notes: 'Notes', servings: 'Servings', time: 'Other time details', prepMinutes: 'Prep time (minutes)', cookMinutes: 'Cook time (minutes)', totalMinutes: 'Total time (minutes)', sourceUrl: 'Original recipe link' };
      const showImportPreview = draft => {
        const parsedTime = RecipeTime.minutes(draft.totalMinutes ?? draft.time);
        draft = { ...draft, time: parsedTime === null ? String(draft.time || '') : '', totalMinutes: parsedTime === null ? '' : String(parsedTime), prepMinutes: String(RecipeTime.minutes(draft.prepMinutes ?? draft.prepTime) ?? ''), cookMinutes: String(RecipeTime.minutes(draft.cookMinutes ?? draft.cookTime) ?? '') };
        pendingImport = draft;
        const entries = Object.entries(fieldLabels).filter(([key]) => typeof draft[key] === 'string' && draft[key].trim());
        panel.querySelector('#nest-preview-fields').innerHTML = entries.length ? entries.map(([key,label]) => '<label><input type="checkbox" name="previewField" value="' + key + '" ' + (form.elements[key].value.trim() ? '' : 'checked') + '> Apply ' + label + '</label><p class="nest-pre">' + esc(draft[key]) + '</p>' + (form.elements[key].value.trim() ? '<p>Current: ' + esc(form.elements[key].value) + '</p>' : '')).join('') : '<p>No recipe fields were recognised. Try editing the recognised text or enter the recipe manually.</p>';
        preview.hidden = false; preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      panel.querySelector('#nest-preview-cancel').onclick = () => { pendingImport = null; preview.hidden = true; panel.querySelector('#nest-preview-fields').innerHTML = ''; };
      panel.querySelector('#nest-preview-apply').onclick = () => {
        if (!pendingImport) return;
        const previousSource = form.elements.sourceUrl.value.trim();
        const replaceSource = panel.querySelector('[name=previewField][value=sourceUrl]')?.checked;
        if (replaceSource && previousSource && !form.elements.sources.value.split('\n').some(line => line.split('|').pop().trim() === previousSource)) form.elements.sources.value += (form.elements.sources.value.trim() ? '\n' : '') + ' | ' + previousSource;
        for (const field of panel.querySelectorAll('[name=previewField]:checked')) form.elements[field.value].value = pendingImport[field.value];
        if (pendingImport.sourceUrl && !form.elements.sources.value.split('\n').some(line => line.split('|').pop().trim() === pendingImport.sourceUrl)) form.elements.sources.value += (form.elements.sources.value.trim() ? '\n' : '') + ' | ' + pendingImport.sourceUrl;
        form.dispatchEvent(new Event('input', { bubbles: true })); pendingImport = null; preview.hidden = true; panel.querySelector('#nest-preview-fields').innerHTML = '';
        form.querySelector('[name=title]').focus();
      };
      const applyPhotoRecipe = draft => showImportPreview(draft);
      const readOnDevice = async () => {
        const file = preparedPhoto; if (!file) return;
        setPhotoBusy(true); photoStatus.textContent = 'Reading ' + file.name + ' on this device. The first use may take a moment to download the reader…';
        try {
          const result = await window.RecipePhoto.readOnDevice(file, progress => {
            if (progress.status === 'recognizing text') photoStatus.textContent = 'Reading ' + file.name + ': ' + Math.round(progress.progress * 100) + '%';
          });
          if (!result.text.trim()) throw new Error('No text was found. Try a clearer, well-lit photo.');
          panel.querySelector('#nest-photo-text').value = result.text;
          panel.querySelector('#nest-photo-review').hidden = false;
          applyPhotoRecipe(result.recipe);
          photoStatus.textContent = 'Reading complete. Review the imported fields below before applying them.';
        } catch (error) { photoStatus.textContent = error.message || 'Could not read this photo on this device. Try another photo.'; }
        finally { setPhotoBusy(false); }
      };
      for (const input of photoInputs) input.addEventListener('change', () => {
        if (!input.files.length) return;
        for (const other of photoInputs) if (other !== input) other.value = '';
        panel.querySelector('#nest-photo-review').hidden = true;
        if (photoUrl) URL.revokeObjectURL(photoUrl); photoUrl = ''; photoImage.removeAttribute('src'); prepareSection.hidden = true;
        rotation = 0; cropInputs.forEach(input => { input.value = '0'; }); prepareSelected();
      });
      deviceButton.onclick = readOnDevice;
      panel.querySelector('#nest-photo-apply').onclick = () => { applyPhotoRecipe(window.RecipePhoto.parseRecipeText(panel.querySelector('#nest-photo-text').value)); photoStatus.textContent = 'Review the edited text in the imported fields below.'; };
      cloudButton.onclick = async () => {
        const file = preparedPhoto; if (!file) return;
        setPhotoBusy(true); photoStatus.textContent = 'Sending ' + file.name + ' to Cloudflare for reading…';
        try {
          const image = await photoForVision(file);
          const result = await api('/api/recipes/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) });
          panel.querySelector('#nest-photo-review').hidden = true;
          applyPhotoRecipe(result.recipe); photoStatus.textContent = 'Cloud reading complete. Review the imported fields below before applying them.';
        } catch (error) { photoStatus.textContent = error.message || 'Cloud photo reading failed.'; } finally { setPhotoBusy(false); }
      };
      panel.querySelector('#nest-url-button').onclick = async event => {
        const status = panel.querySelector('#nest-url-status'), button = event.currentTarget;
        button.disabled = true; status.textContent = 'Reading recipe...';
        try {
          const result = await api('/api/recipes/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: panel.querySelector('#nest-url').value }) });
          const imported = importedRecipe(result.recipe); imported.sourceUrl = result.sourceUrl;
          showImportPreview(imported);
          status.textContent = result.notesWarning || 'Recipe read. Review the imported fields below.';
        } catch (error) { status.textContent = `${error.message} You can use JSON import instead.`; } finally { button.disabled = false; }
      };
      const batchReview = panel.querySelector('#nest-batch-review'), batchStatus = panel.querySelector('#nest-batch-status'), batchSummary = panel.querySelector('#nest-batch-summary'), batchReport = panel.querySelector('#nest-batch-report');
      let batch = [], batchIndex = 0, selected = [], states = [], errors = [];
      const payload = item => ({ title: String(item.title || ''), category: String(item.category || ''), ingredients: String(item.ingredients || ''), instructions: String(item.instructions || ''), notes: String(item.notes || ''), servings: String(item.servings || ''), time: String(item.time || ''), primaryRecipeId: item.primaryRecipeId || '', prepMinutes: RecipeTime.minutes(item.prepMinutes), cookMinutes: RecipeTime.minutes(item.cookMinutes), totalMinutes: RecipeTime.minutes(item.totalMinutes), sourceUrl: String(item.sourceUrl || ''), photo: typeof item.photo === 'string' ? item.photo : '', public: item.public, visibility: item.public ? 'public' : item.visibility === 'family' ? 'family' : 'private', tags: item.tags, sources: item.sources, lineNotes: item.lineNotes });
      const isDuplicate = (item, index) => RecipeDuplicates.find(item, [...this.nestRecipes, ...batch.slice(0, index)]).length > 0;
      const renderSummary = () => {
        batchSummary.innerHTML = '<details open><summary>Batch selection (' + states.filter(state => state === 'pending').length + ' remaining)</summary><p>Review each entry below. Potential duplicates are left unchecked; select one only if you want another copy.</p>' + batch.map((item, i) => '<details><summary>' + esc(item.title || 'Untitled recipe') + (isDuplicate(item, i) ? ' — possible duplicate' : '') + ' — ' + esc(states[i]) + '</summary><label><input type="checkbox" class="nest-batch-select" data-index="' + i + '" ' + (selected[i] ? 'checked ' : '') + (states[i] !== 'pending' ? 'disabled' : '') + '> Include this recipe</label><p>' + (item.public ? 'Public' : item.visibility === 'family' ? 'Family' : 'Private') + (item.photo ? ' · Photo attached' : '') + (item.sourceUrl ? ' · ' + esc(item.sourceUrl) : '') + '</p>' + (this.nestRecipes.some(r => r.mine && !r.primaryRecipeId) ? '<label>Save as variant of <select class="nest-batch-primary" data-index="' + i + '"><option value="">Separate recipe</option>' + this.nestRecipes.filter(r => r.mine && !r.primaryRecipeId).map(r => '<option value="' + esc(r.id) + '" ' + (item.primaryRecipeId === r.id ? 'selected' : '') + '>' + esc(r.title) + '</option>').join('') + '</select></label>' : '') + '<p>Ingredients:</p><p class="nest-pre">' + esc(item.ingredients) + '</p><p>Method:</p><p class="nest-pre">' + esc(item.instructions) + '</p>' + (errors[i] ? '<p role="alert">' + esc(errors[i]) + '</p>' : '') + '</details>').join('') + '<button type="button" class="nest-primary" id="nest-batch-save-selected">Save selected recipes</button></details>';
        for (const checkbox of batchSummary.querySelectorAll('.nest-batch-select')) checkbox.onchange = () => { selected[Number(checkbox.dataset.index)] = checkbox.checked; };
        for (const select of batchSummary.querySelectorAll('.nest-batch-primary')) select.onchange = () => { const index = Number(select.dataset.index); batch[index].primaryRecipeId = select.value; if (select.value && states[index] === 'pending') selected[index] = true; renderSummary(); }; 
        batchSummary.querySelector('#nest-batch-save-selected').onclick = async event => {
          const indexes = batch.map((_, i) => i).filter(i => states[i] === 'pending' && selected[i]);
          if (!indexes.length) { batchReport.textContent = 'Select at least one recipe to save.'; return; }
          const button = event.currentTarget; button.disabled = true; const form = batchReview.querySelector('form'); if (form) for (const control of form.elements) control.disabled = true;
          let saved = 0, failed = 0;
          for (const i of indexes) {
            batchReport.textContent = 'Saving ' + (saved + failed + 1) + ' of ' + indexes.length + '…';
            try { const result = await api('/api/recipes', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload(batch[i])) }); states[i] = 'saved'; selected[i] = false; errors[i] = ''; this.nestRecipes.unshift(result.recipe); saved++; }
            catch (error) { errors[i] = error.message || 'Could not save recipe.'; failed++; }
          }
          batchIndex = Math.max(0, states.findIndex(state => state === 'pending')); showBatch();
          batchReport.textContent = saved + ' saved' + (failed ? '; ' + failed + ' could not be saved. Review their errors and retry.' : '.') ;
        };
      };
      const showBatch = () => {
        renderSummary();
        while (batchIndex < batch.length && states[batchIndex] !== 'pending') batchIndex++;
        if (batchIndex >= batch.length) { batchReview.innerHTML = ''; batchStatus.textContent = 'Batch review complete.'; return; }
        const item = batch[batchIndex];
        batchStatus.textContent = 'Recipe ' + (batchIndex + 1) + ' of ' + batch.length + '. Review before saving.' + (isDuplicate(item, batchIndex) ? ' Possible duplicate: check the name and source.' : '');
        batchReview.innerHTML = '<form id="nest-batch-form"><label>Batch recipe name <input name="title" required maxlength="120" value="' + esc(item.title) + '"></label><label>Batch category <input name="category" maxlength="80" value="' + esc(item.category) + '"></label><label>Batch ingredients <textarea name="ingredients" required maxlength="12000" rows="5">' + esc(item.ingredients) + '</textarea></label><label>Batch method <textarea name="instructions" required maxlength="20000" rows="5">' + esc(item.instructions) + '</textarea></label><label>Batch servings <input name="servings" maxlength="80" value="' + esc(item.servings) + '"></label><label>Batch other time details <input name="time" maxlength="80" value="' + esc(item.time) + '"></label><label>Batch prep time (minutes) <input name="prepMinutes" type="number" min="0" max="10080" step="1" value="' + esc(item.prepMinutes) + '"></label><label>Batch cook time (minutes) <input name="cookMinutes" type="number" min="0" max="10080" step="1" value="' + esc(item.cookMinutes) + '"></label><label>Batch total time (minutes) <input name="totalMinutes" type="number" min="0" max="10080" step="1" value="' + esc(item.totalMinutes) + '"></label><label>Batch notes <textarea name="notes" maxlength="20000">' + esc(item.notes) + '</textarea></label><label>Batch source URL <input name="sourceUrl" type="url" maxlength="2048" value="' + esc(item.sourceUrl) + '"></label><label><input name="public" type="checkbox" ' + (item.public ? 'checked' : '') + '> Share this batch recipe publicly</label><label><input name="familyOnly" type="checkbox" ' + (item.visibility === 'family' ? 'checked' : '') + '> Share this batch recipe with family</label><p class="nest-batch-error" role="alert"></p><button type="submit" class="nest-primary">Save recipe and continue</button><button type="button" class="nest-batch-skip">Skip this recipe</button></form>';
        const batchForm = batchReview.querySelector('form');
        const sync = () => { for (const key of ['title','category','ingredients','instructions','servings','time','notes','sourceUrl']) item[key] = batchForm.elements[key].value; for (const key of ['prepMinutes','cookMinutes','totalMinutes']) item[key] = batchForm.elements[key].value; item.public = batchForm.elements.public.checked; item.visibility = item.public ? 'public' : batchForm.elements.familyOnly.checked ? 'family' : 'private'; };
        batchForm.addEventListener('input', sync); batchForm.addEventListener('change', event => { if (event.target === batchForm.elements.public && event.target.checked) batchForm.elements.familyOnly.checked = false; if (event.target === batchForm.elements.familyOnly && event.target.checked) batchForm.elements.public.checked = false; sync(); if (isDuplicate(item, batchIndex)) selected[batchIndex] = false; renderSummary(); });
        batchForm.querySelector('.nest-batch-skip').onclick = () => { states[batchIndex] = 'skipped'; selected[batchIndex] = false; batchIndex++; showBatch(); };
        batchForm.onsubmit = async event => { event.preventDefault(); sync(); const button = batchForm.querySelector('[type=submit]'); button.disabled = true;
          try { if (isDuplicate(item, batchIndex) && !item.primaryRecipeId && !confirm('A recipe with this name or source may already exist. Save another copy?')) { button.disabled = false; return; } const result = await api('/api/recipes', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload(item)) }); this.nestRecipes.unshift(result.recipe); states[batchIndex] = 'saved'; selected[batchIndex] = false; batchIndex++; showBatch(); }
          catch (error) { batchForm.querySelector('.nest-batch-error').textContent = error.message; button.disabled = false; }
        };
      };
      panel.querySelector('#nest-batch-load').onclick = () => { try { const raw = JSON.parse(panel.querySelector('#nest-batch-json').value); if (!Array.isArray(raw) || !raw.length || raw.length > 100) throw new Error('Provide a JSON array containing 1 to 100 recipes.'); const parsed = raw.map((item, i) => { try { if (!item || Array.isArray(item) || typeof item !== 'object') throw new Error('Expected a recipe object.'); return { ...importedRecipe(item), photo: typeof item.photo === 'string' ? item.photo : '', public: item.visibility === 'family' || item.visibility === 'private' ? false : item.public !== false, visibility: item.visibility === 'family' ? 'family' : item.public === false || item.visibility === 'private' ? 'private' : 'public', tags: Array.isArray(item.tags) ? item.tags : [], sources: Array.isArray(item.sources) ? item.sources : [], lineNotes: Array.isArray(item.lineNotes) ? item.lineNotes : [] }; } catch (error) { throw new Error('Recipe ' + (i + 1) + ': ' + error.message); } }); batch = parsed; batchIndex = 0; states = batch.map(() => 'pending'); errors = batch.map(() => ''); selected = batch.map((item, i) => !isDuplicate(item, i)); batchReport.textContent = ''; showBatch(); } catch (error) { batchStatus.textContent = 'Could not read batch: ' + error.message; } };
      panel.querySelector('#nest-import-button').onclick = () => { try { const imported = importedRecipe(JSON.parse(panel.querySelector('#nest-import').value)); showImportPreview(imported); panel.querySelector('#nest-import-status').textContent = 'Recipe read. Review the imported fields below.'; } catch (error) { panel.querySelector('#nest-import-status').textContent = `Could not import: ${error.message}`; } };
      const saveRecipe = async action => {
        const button = form.querySelector('[type="submit"]'); button.disabled = true;
        try {
          const data = {}; for (const key of ['title','category','ingredients','instructions','notes','servings','time','sourceUrl']) data[key] = form.elements[key].value;
          data.tags = form.elements.tags.value.split(',').map(tag => tag.trim()).filter(Boolean);
          data.sources = form.elements.sources.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => { const separator = line.indexOf('|'); return separator < 0 ? { label: line, url: '' } : { label: line.slice(0, separator).trim(), url: line.slice(separator + 1).trim() }; });
          data.lineNotes = form.elements.lineNotes.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => { const first = line.indexOf('|'), second = line.indexOf('|', first + 1); if (first < 0 || second < 0) throw new Error('Use section | exact recipe line | note for each line note.'); return { section: line.slice(0, first).trim().toLowerCase(), line: line.slice(first + 1, second).trim(), note: line.slice(second + 1).trim() }; });
          for (const key of ['prepMinutes','cookMinutes','totalMinutes']) data[key] = form.elements[key].value === '' ? null : Number(form.elements[key].value);
          const total = RecipeTime.total(data); if (total !== null && (!data.time || RecipeTime.minutes(data.time) !== null)) data.time = RecipeTime.format(total);
          data.public = form.elements.public.checked; data.visibility = data.public ? 'public' : form.elements.familyOnly.checked ? 'family' : 'private'; data.primaryRecipeId = form.elements.primaryRecipeId.value;
          const duplicates = RecipeDuplicates.find(data, this.nestRecipes, recipe.id).filter(item => !recipe.id || (recipe.primaryRecipeId || recipe.id) !== (item.primaryRecipeId || item.id));
          if (!recipe.id && duplicates.length && !action && !data.primaryRecipeId) {
            const choice = panel.querySelector('#nest-duplicate-choice'); const owned = duplicates.filter(item => item.mine);
            choice.hidden = false; choice.innerHTML = '<p>Possible matching recipe. Choose how to continue.</p>' + (owned.length ? '<label>Matching recipe <select id="nest-duplicate-target">' + owned.map(item => '<option value="' + esc(item.id) + '">' + esc(item.title) + '</option>').join('') + '</select></label><button type="button" id="nest-duplicate-variant">Save as a linked variant</button><button type="button" id="nest-duplicate-update">Review changes to existing recipe</button>' : '') + '<button type="button" id="nest-duplicate-copy">Save separate copy</button><button type="button" id="nest-duplicate-cancel">Cancel</button>';
            choice.querySelector('#nest-duplicate-variant')?.addEventListener('click', () => saveRecipe('variant'));
            choice.querySelector('#nest-duplicate-update')?.addEventListener('click', () => saveRecipe('update'));
            choice.querySelector('#nest-duplicate-copy').onclick = () => saveRecipe('copy'); choice.querySelector('#nest-duplicate-cancel').onclick = () => { choice.hidden = true; };
            button.disabled = false; choice.scrollIntoView({ behavior:'smooth', block:'center' }); return;
          }
          if (action === 'variant' || action === 'update') {
            const target = this.nestRecipes.find(item => item.mine && item.id === panel.querySelector('#nest-duplicate-target').value);
            if (!target) throw new Error('The matching recipe is no longer available.');
            if (action === 'update') { this.renderRecipeForm(target, data); return; }
            data.primaryRecipeId = target.primaryRecipeId || target.id;
          }
          data.photo = form.elements.photoFile.files[0] ? await photoData(form.elements.photoFile.files[0]) : (form.elements.removePhoto?.checked ? '' : recipe.photo || '');
          await api(recipe.id ? `/api/recipes/${recipe.id}` : '/api/recipes', { method: recipe.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          try { sessionStorage.removeItem(draftKey); } catch {} await this.showRecipeHub();
        } catch (error) { panel.querySelector('#nest-error').textContent = error.message; button.disabled = false; }
      };
      form.addEventListener('submit', event => { event.preventDefault(); saveRecipe(''); });
      if (importedDraft) showImportPreview(importedDraft);
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); form.elements.title.focus();
    }
  });
})();

