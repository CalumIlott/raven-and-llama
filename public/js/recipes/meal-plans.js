(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const request = async (url, method = 'GET', body) => {
    const response = await fetch(url, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Unable to update the meal plan.'); return result;
  };
  const monday = () => { const now = new Date(); const day = now.getDay(); now.setDate(now.getDate() - ((day + 6) % 7)); return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-'); };
  Object.assign(App.prototype, {
    async showMealPlans() {
      if (!ProfileManager.isAuthenticated()) return;
      const panel = document.getElementById('nest-panel');
      panel.innerHTML = '<section class="nest-panel"><p role="status">Loading meal plans…</p></section>';
      try { const { plans } = await request('/api/meal-plans'); if (!panel.isConnected) return; this.renderMealPlans(plans); }
      catch (error) { panel.innerHTML = '<section class="nest-panel"><p role="alert">' + escape(error.message) + '</p></section>'; }
    },
    renderMealPlans(plans) {
      const panel = document.getElementById('nest-panel');
      panel.innerHTML = `<section class="nest-panel" aria-labelledby="meal-plan-heading"><button type="button" class="nest-close">Close</button><h2 id="meal-plan-heading">Meal plans</h2><p>Plan your week with recipes or your own ideas, then choose which family members can view or edit it.</p><div class="nest-meal-list">${plans.length ? plans.map(plan => `<button type="button" data-plan="${escape(plan.id)}"><strong>${escape(plan.title)}</strong><span>Week of ${escape(plan.weekStart)} · ${escape(plan.permission)} · ${escape(plan.ownerName)}</span></button>`).join('') : '<p>No meal plans yet.</p>'}</div><form id="meal-create"><h3>Create a plan</h3><label>Plan name <input name="title" maxlength="100" required placeholder="e.g. This week"></label><label>Week starting <input name="weekStart" type="date" required value="${monday()}"></label><button class="nest-primary" type="submit">Create meal plan</button></form><p id="meal-error" role="alert"></p></section>`;
      panel.querySelector('.nest-close').onclick = () => { panel.innerHTML = ''; };
      for (const button of panel.querySelectorAll('[data-plan]')) button.onclick = async () => { try { await this.openMealPlan(button.dataset.plan); } catch (error) { panel.querySelector('#meal-error').textContent = error.message; } };
      panel.querySelector('#meal-create').onsubmit = async event => { event.preventDefault(); const form = event.currentTarget; try { const { plan } = await request('/api/meal-plans', 'POST', {title:form.elements.title.value, weekStart:form.elements.weekStart.value, entries:[]}); await this.openMealPlan(plan.id); } catch (error) { panel.querySelector('#meal-error').textContent = error.message; } };
      panel.scrollIntoView({ behavior:'smooth', block:'start' }); panel.querySelector('h2').focus?.();
    },
    async openMealPlan(id) {
      const { plan } = await request('/api/meal-plans/' + id); const members = plan.permission === 'owner' ? (await request('/api/meal-plans/' + id + '/members')).members : [];
      this.renderMealPlan(plan, members);
    },
    renderMealPlan(plan, members) {
      const panel = document.getElementById('nest-panel'); const editable = plan.permission !== 'view';
      const recipeById = new Map(this.nestRecipes.map(recipe => [recipe.id, recipe]));
      const entries = plan.entries.map(entry => ({...entry})); let dirty = false;
      const renderEntries = () => { const list = panel.querySelector('#meal-entries'); list.innerHTML = entries.length ? entries.map((entry, i) => { const recipe = recipeById.get(entry.recipeId); return `<li><span><strong>${escape(entry.date)} · ${escape(entry.meal)}</strong><br>${entry.recipeId && recipe ? `<button type="button" data-meal-recipe="${escape(recipe.id)}">${escape(recipe.title)}</button>` : escape(entry.recipeId ? 'Private or unavailable recipe' : entry.text)}</span>${editable ? `<button type="button" data-remove-entry="${i}" aria-label="Remove meal ${i + 1}">Remove</button>` : ''}</li>`; }).join('') : '<li>No meals added yet.</li>'; for (const button of list.querySelectorAll('[data-remove-entry]')) button.onclick = () => { entries.splice(Number(button.dataset.removeEntry),1); dirty = true; renderEntries(); }; for (const button of list.querySelectorAll('[data-meal-recipe]')) button.onclick = () => { if (dirty && !confirm('Discard unsaved meal plan changes?')) return; this.renderRecipeDetail(recipeById.get(button.dataset.mealRecipe)); }; };
      panel.innerHTML = `<section class="nest-panel" aria-labelledby="meal-plan-detail"><button type="button" id="meal-back">← All meal plans</button><h2 id="meal-plan-detail">${escape(plan.title)}</h2><p>Week of ${escape(plan.weekStart)} · ${escape(plan.permission)} access · owned by ${escape(plan.ownerName)}</p><p>Private recipes are visible only to accounts that can already see them.</p><ul id="meal-entries" class="nest-meal-entries"></ul>${editable ? `<form id="meal-add"><h3>Add a meal</h3><div class="nest-form-row"><label>Date <input name="date" type="date" value="${escape(plan.weekStart)}" required></label><label>Meal <input name="meal" value="Dinner" maxlength="40" required></label></div><label>Recipe or custom meal <select name="recipe"><option value="">Custom meal</option>${this.nestRecipes.map(r => `<option value="${escape(r.id)}">${escape(r.title)}${r.public ? '' : r.visibility === 'family' ? ' (family)' : ' (private)'}</option>`).join('')}</select></label><label id="meal-custom-label">Custom meal <input name="text" maxlength="200" placeholder="e.g. Takeout or eating out"></label><button type="submit">Add to plan</button></form><div class="nest-actions"><button type="button" class="nest-primary" id="meal-save">Save changes</button></div>` : ''}${plan.permission === 'owner' ? `<details id="meal-share"><summary>Share with family</summary><p>Choose access separately for each family member. Private recipes remain private unless shared with the family.</p><div id="meal-members">${members.length ? members.map(member => `<div class="nest-meal-member"><span>${escape(member.username)}</span><select aria-label="Permission for ${escape(member.username)}" data-member-role="${escape(member.accountId)}" data-current="${escape(member.permission)}"><option value="none" ${member.permission === 'none' ? 'selected' : ''}>No access</option><option value="view" ${member.permission === 'view' ? 'selected' : ''}>View only</option><option value="edit" ${member.permission === 'edit' ? 'selected' : ''}>View and edit</option></select></div>`).join('') : '<p>No other family members yet. Open Account → Family &amp; sharing to invite someone.</p>'}</div></details><button type="button" id="meal-delete">Delete meal plan</button>` : ''}<p id="meal-status" role="status" aria-live="polite"></p></section>`;
      const status = panel.querySelector('#meal-status'); renderEntries(); panel.querySelector('#meal-back').onclick = () => { if (!dirty || confirm('Discard unsaved meal plan changes?')) this.showMealPlans(); };
      if (editable) {
        const form = panel.querySelector('#meal-add'); const custom = panel.querySelector('#meal-custom-label');
        form.elements.recipe.onchange = () => { custom.hidden = Boolean(form.elements.recipe.value); };
        form.onsubmit = event => { event.preventDefault(); const recipeId = form.elements.recipe.value, text = form.elements.text.value.trim(); if (!recipeId && !text) { status.textContent = 'Enter a custom meal or choose a recipe.'; return; } entries.push({date:form.elements.date.value,meal:form.elements.meal.value,recipeId,text:recipeId ? '' : text}); dirty = true; form.elements.text.value = ''; status.textContent = 'Meal added. Save changes when ready.'; renderEntries(); };
        panel.querySelector('#meal-save').onclick = async event => { event.currentTarget.disabled = true; try { const result = await request('/api/meal-plans/' + plan.id,'PUT',{...plan,entries}); plan = result.plan; dirty = false; status.textContent = 'Meal plan saved.'; } catch(error) { status.textContent = error.message; } finally { event.currentTarget.disabled = false; } };
      }
      if (plan.permission === 'owner') {
        for (const select of panel.querySelectorAll('[data-member-role]')) select.onchange = async () => { const previous = select.dataset.current; status.textContent = 'Updating permission…'; try { if (select.value === 'none') await request('/api/meal-plans/' + plan.id + '/members/' + select.dataset.memberRole,'DELETE'); else await request('/api/meal-plans/' + plan.id + '/members/' + select.dataset.memberRole,'PUT',{permission:select.value}); select.dataset.current = select.value; status.textContent = 'Permission updated.'; } catch(error) { select.value = previous; status.textContent = error.message; } };
        panel.querySelector('#meal-delete').onclick = async () => { if (!confirm('Delete this meal plan for everyone?')) return; try { await request('/api/meal-plans/' + plan.id,'DELETE'); await this.showMealPlans(); } catch(error) { status.textContent = error.message; } };
      }
      panel.scrollIntoView({behavior:'smooth',block:'start'});
    }
  });
})();
