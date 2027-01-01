(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const api = async (path, method = 'GET', body) => {
    const response = await fetch(path, { method, ...(body ? { headers: { 'Content-Type':'application/json' }, body: JSON.stringify(body) } : {}) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Unable to manage your family.'); return result;
  };
  Object.assign(App.prototype, {
    async showFamilySettings() {
      if (!ProfileManager.isAuthenticated()) return;
      const view = document.getElementById('account-family-view'); if (!view) return;
      document.getElementById('account-settings-view')?.classList.add('hidden');
      document.getElementById('account-avatar-picker')?.classList.add('hidden');
      document.getElementById('cosmetic-shop')?.classList.add('hidden');
      view.classList.remove('hidden');
      document.getElementById('account-modal-title').textContent = 'Family & sharing';
      document.getElementById('account-modal-description').textContent = 'Manage the people in your family group.';
      view.innerHTML = '<p role="status">Loading your family…</p>';
      const requestId = this.familySettingsRequest = (this.familySettingsRequest || 0) + 1;
      try {
        const { family } = await api('/api/family');
        if (requestId !== this.familySettingsRequest || view.classList.contains('hidden') || !ProfileManager.isAuthenticated()) return;
        this.renderFamilySettings(family);
      } catch (error) {
        if (requestId === this.familySettingsRequest && !view.classList.contains('hidden')) view.innerHTML = '<button type="button" class="account-family-back">← Account settings</button><p role="alert">' + escape(error.message) + '</p>';
        view.querySelector('.account-family-back')?.addEventListener('click', () => this.showAccountSettings());
      }
    },
    renderFamilySettings(family) {
      const view = document.getElementById('account-family-view');
      const token = this.pendingFamilyInvite || '';
      view.innerHTML = `<button type="button" class="account-family-back">← Account settings</button>
        <div class="account-family-intro"><h4>Share with your family</h4><p>A family group connects accounts across Raven &amp; Llama. Each person signs in with their own account.</p><ul><li>Existing private recipes stay private. You can choose to share a recipe with your family.</li><li>Meal-plan owners choose view or edit access for each family member.</li><li>Learning progress and account settings remain separate.</li></ul></div>
        ${family ? `<section class="account-family-section" aria-labelledby="family-group-title"><h4 id="family-group-title">${escape(family.name)}</h4><p>You are ${family.role === 'owner' ? 'the family owner' : 'a family member'}.</p><h5>Members</h5><ul class="account-family-members">${family.members.map(member => `<li><span>${escape(member.username)} <small>· ${member.role === 'owner' ? 'Owner' : 'Member'}</small></span>${family.role === 'owner' && member.role !== 'owner' ? `<button type="button" data-family-remove="${escape(member.accountId)}" aria-label="Remove ${escape(member.username)} from family">Remove</button>` : ''}</li>`).join('')}</ul>${family.role === 'owner' ? `<h5>Invite someone</h5><p>Create a link and share it with one person. They need their own account. Links expire after seven days and can be used once.</p><button type="button" class="account-family-primary" id="family-invite">Create invitation link</button><label id="family-link-label" hidden>Invitation link <input id="family-link" readonly></label><button type="button" id="family-copy" hidden>Copy link</button><button type="button" id="family-revoke">Revoke unused links</button><h5>Family management</h5><p>Deleting the family removes everyone’s family access. Their accounts and private recipes are kept.</p><button type="button" class="account-family-danger" id="family-delete">Delete family</button>` : `<p>Leaving removes your access to family-shared content. Your account and private recipes are kept.</p><button type="button" class="account-family-danger" id="family-leave">Leave family</button>`}</section>` : `<div class="account-family-grid"><form id="family-create" class="account-family-section"><h4>Create a family</h4><p>Create a group, then invite the people you want to share with. An account can belong to one family.</p><label>Family name <input name="name" maxlength="80" required></label><button type="submit" class="account-family-primary">Create family</button></form><form id="family-join" class="account-family-section"><h4>Join a family</h4><p>Have an invitation? Open the link or paste it here. You can belong to one family at a time.</p><label>Family invitation link <input name="invite" value="${escape(token)}" required placeholder="Paste an invitation link"></label><button type="submit" class="account-family-primary">Join family</button>${token ? '<button type="button" id="family-dismiss-invite">Dismiss invitation</button>' : ''}</form></div>`}
        <p id="family-status" class="account-family-status" role="status" aria-live="polite"></p>`;
      const status = view.querySelector('#family-status');
      view.querySelector('.account-family-back').onclick = () => this.showAccountSettings();
      view.querySelector('#family-create')?.addEventListener('submit', async event => { event.preventDefault(); const button=event.currentTarget.querySelector('[type=submit]'); button.disabled=true; try { await api('/api/family','POST',{name:event.currentTarget.elements.name.value}); await this.showFamilySettings(); } catch(error) { status.textContent=error.message; button.disabled=false; } });
      view.querySelector('#family-join')?.addEventListener('submit', async event => { event.preventDefault(); const form=event.currentTarget, button=form.querySelector('[type=submit]'); let input=form.elements.invite.value.trim(); button.disabled=true; try { if (input.includes('#')) input=new URLSearchParams(new URL(input,location.href).hash.slice(1)).get('family-invite') || ''; await api('/api/family/accept','POST',{token:input}); this.clearFamilyInvite(); this.familyMembershipChanged=true; await this.showFamilySettings(); } catch(error) { status.textContent=error.message; button.disabled=false; } });
      view.querySelector('#family-dismiss-invite')?.addEventListener('click', () => { this.clearFamilyInvite(); this.renderFamilySettings(null); });
      view.querySelector('#family-invite')?.addEventListener('click', async event => { const button=event.currentTarget; button.disabled=true; try { const result=await api('/api/family/invitations','POST',{}); const input=view.querySelector('#family-link'); input.value=location.origin+'/#family-invite='+result.token; view.querySelector('#family-link-label').hidden=false; view.querySelector('#family-copy').hidden=false; input.select(); status.textContent='Your link is ready. Copy it and send it to the person you want to invite.'; } catch(error) { status.textContent=error.message; } finally { button.disabled=false; } });
      view.querySelector('#family-copy')?.addEventListener('click', async () => { const input=view.querySelector('#family-link'); try { await navigator.clipboard.writeText(input.value); status.textContent='Invitation link copied.'; } catch { input.focus(); input.select(); status.textContent='Select and copy the invitation link above.'; } });
      view.querySelector('#family-revoke')?.addEventListener('click', async () => { try { await api('/api/family/invitations','DELETE'); view.querySelector('#family-link-label').hidden=true; view.querySelector('#family-copy').hidden=true; view.querySelector('#family-link').value=''; status.textContent='Unused invitation links have been revoked.'; } catch(error) { status.textContent=error.message; } });
      for (const button of view.querySelectorAll('[data-family-remove]')) button.onclick = async () => { if (!confirm('Remove this person from your family? They will lose access to family-shared recipes and meal plans.')) return; try { await api('/api/family/members/'+button.dataset.familyRemove,'DELETE'); this.familyMembershipChanged=true; await this.showFamilySettings(); } catch(error) { status.textContent=error.message; } };
      view.querySelector('#family-leave')?.addEventListener('click', async () => { if (!confirm('Leave your family? You will lose access to family-shared recipes and meal plans.')) return; try { await api('/api/family/leave','POST',{}); this.familyMembershipChanged=true; await this.showFamilySettings(); } catch(error) { status.textContent=error.message; } });
      view.querySelector('#family-delete')?.addEventListener('click', async () => { if (!confirm('Delete this family? All members will lose access to its family-shared recipes and meal plans.')) return; try { await api('/api/family','DELETE'); this.familyMembershipChanged=true; await this.showFamilySettings(); } catch(error) { status.textContent=error.message; } });
      view.querySelector('.account-family-back').focus();
    },
    clearFamilyInvite() {
      this.pendingFamilyInvite = '';
      const params = new URLSearchParams(location.hash.slice(1));
      if (!params.has('family-invite')) return;
      params.delete('family-invite'); const hash = params.toString();
      history.replaceState(history.state, '', location.pathname + location.search + (hash ? '#' + hash : ''));
    }
  });
})();
