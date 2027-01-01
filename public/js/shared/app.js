function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function renderAvatarArtwork(avatar) {
  return avatar?.image
    ? `<img class="profile-avatar-art" src="${avatar.image}" alt="">`
    : avatar?.emoji || '';
}

window.brandWordmark = () => '<span class="brand-wordmark"><span>Raven</span> <span class="brand-wordmark__amp">&amp;</span> <span>Llama</span></span>';

// Raven & Llama: Multi-Tiered Educational Platform Controller
class App {
  constructor() {
    this.currentView = 'home';
    this.selectedBeltId = null;
    this.dialogFocusReturn = new Map();
  }

  async init() {
    this.isInitializing = true;
    const familyInvite = new URLSearchParams(location.hash.slice(1)).get('family-invite');
    this.pendingFamilyInvite = /^[0-9a-f]{64}$/.test(familyInvite || '') ? familyInvite : '';
    await ProfileManager.initialize();
    this.updateHeader();
    const module = this.moduleForPath();
    const profileModule = this.isHomePage() && ProfileManager.isAuthenticated()
      ? ProfileManager.getActiveProfile().lastModule
      : null;
    if (!window.gameEngine.restoreSession()) this.showModule(module || profileModule);
    this.isInitializing = false;
    this.attachEventListeners();
    if (this.pendingFamilyInvite) this.openProfileModal();
  }

  moduleForPath() {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    return {
      '/learning': 'learning-centre',
      '/learning-centre': 'learning-centre',
      '/learning-centre/maths': 'maths-world',
      '/learning-centre/science': 'science-lab',
      '/learning-centre/science/explorers': 'science-explorers',
      '/learning-centre/science/ecosystem': 'science-ecosystem',
      '/learning-centre/history': 'history-discovery',
      '/learning-centre/history/artifact-detective': 'history-artifact-detective',
      '/learning-centre/brain-power': 'brain-power-hub',
      '/learning-centre/quests': 'learning-quests',
      '/learning-centre/life-skills/party-planner': 'life-skills-party',
      '/learning-centre/geography': 'geography-world',
      '/learning-centre/geography/flag-detective': 'geography-flag-detective',
      '/learning-centre/geography/capital-cities': 'geography-capital-cities',
      '/recipes': 'recipes',
      '/games': 'games',
      '/critter-catch': 'critter-catch',
      '/dojo': 'dojo',
      '/timetables': 'timetables',
      '/telling-time': 'telling-time',
      '/spelling': 'spelling',
      '/learning-centre/spelling': 'spelling'
    }[path] || null;
  }

  isHomePage() {
    const { pathname, search, hash } = window.location;
    return (pathname === '/' || pathname === '/index.html') && !search && !hash;
  }

  showModule(module) {
    window.SpellingPronunciation?.cancel();
    const views = {
      learning: () => this.showLearningCentre(),
      'learning-centre': () => this.showLearningCentre(),
      'learning-quests': () => this.showLearningQuests(),
      'maths-world': () => this.showMathsWorld(),
      'science-lab': () => this.showScienceLab(),
      'science-explorers': () => this.showScienceExplorers(),
      'science-ecosystem': () => this.showScienceEcosystemSandbox(),
      'history-discovery': () => this.showHistoryHub(),
      'history-artifact-detective': () => this.startHistoryArtifactDetective(),
      'brain-power-hub': () => this.showBrainPowerHub(),
      'life-skills-party': () => this.startPartyPlanner(),
      'geography-world': () => this.showGeographyWorld(),
      'geography-flag-detective': () => this.startGeographyFlagDetective(),
      'geography-capital-cities': () => this.startGeographyCapitalCities(),
      recipes: () => this.showRecipeHub(),
      games: () => this.showGamesHub(),
      'critter-catch': () => this.showCritterCatch(),
      dojo: () => this.showDojoHub(),
      timetables: () => this.showTimesTables(),
      'telling-time': () => this.showTellingTime(),
      spelling: () => this.showSpellingSafari()
    };
    (views[module] || (() => this.showRavenAndLlamaHome()))();
  }

  rememberModule(module, path = `/${module}`) {
    const profile = ProfileManager.getActiveProfile();
    this.navigateToPath(path);
    if (ProfileManager.isAuthenticated() && profile.lastModule !== module) {
      void ProfileManager.updateProfile({ ...profile, lastModule: module });
    }
  }

  navigateToPath(path, replace = false) {
    if (window.location.pathname === path) return;
    window.SpellingPronunciation?.cancel();
    if (replace || this.isInitializing) window.history.replaceState(null, '', path);
    else window.history.pushState(null, '', path);
    window.scrollTo?.(0, 0);
  }

  showHomeRoute() {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (['/learning', '/learning-centre', '/learning-centre/maths', '/learning-centre/science', '/learning-centre/science/ecosystem', '/learning-centre/history', '/learning-centre/history/artifact-detective', '/learning-centre/brain-power', '/learning-centre/quests', '/learning-centre/life-skills/party-planner', '/learning-centre/geography', '/learning-centre/spelling', '/recipes', '/games', '/critter-catch', '/dojo', '/timetables', '/telling-time', '/spelling'].includes(path)) {
      this.navigateToPath('/');
    }
  }

  attachEventListeners() {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const initAudio = () => {
      window.soundFX?.init();
      document.removeEventListener('click', initAudio);
      document.removeEventListener('keydown', initAudio);
    };
    document.addEventListener('click', initAudio);
    document.addEventListener('keydown', initAudio);
    document.addEventListener('keydown', event => this.handleDialogKeydown(event));
    document.addEventListener('click', event => this.handleClickAction(event));
    document.addEventListener('submit', event => this.handleSubmitAction(event));
    document.addEventListener('change', event => this.handleChangeAction(event));
    document.addEventListener('input', event => this.handleInputAction(event));
    document.addEventListener('dragstart', event => this.handleNativeDragStart(event));
    document.addEventListener('dragover', event => this.handleNativeDragOver(event));
    document.addEventListener('dragleave', event => this.handleNativeDragLeave(event));
    document.addEventListener('drop', () => this.clearNativeDragFeedback());
    document.addEventListener('dragend', () => this.clearNativeDragFeedback());
    window.addEventListener('hashchange', () => {
      const token = new URLSearchParams(location.hash.slice(1)).get('family-invite');
      if (!/^[0-9a-f]{64}$/.test(token || '')) return;
      this.pendingFamilyInvite = token;
      const modal = document.getElementById('profile-modal');
      if (modal && !modal.classList.contains('hidden')) {
        if (ProfileManager.isAuthenticated()) void this.showFamilySettings();
        else this.setAccountMessage('Sign in or create an account to accept your family invitation.', false);
      } else this.openProfileModal();
    });
    window.addEventListener('popstate', () => {
      this.showModule(this.moduleForPath());
      window.scrollTo?.(0, 0);
    });
  }

  handleNativeDragStart(event) {
    const source = event.target?.closest?.('[draggable="true"]:not(:disabled)');
    if (!source || !event.dataTransfer) return;

    document.body.classList.add('activity-drag-active');
    source.classList.add('activity-drag-source');
    const preview = source.cloneNode(true);
    const bounds = source.getBoundingClientRect();
    preview.removeAttribute('id');
    preview.removeAttribute('draggable');
    preview.setAttribute('aria-hidden', 'true');
    preview.classList.add('activity-drag-preview');
    preview.style.width = `${bounds.width}px`;
    preview.style.height = `${bounds.height}px`;
    document.body.append(preview);

    if (typeof event.dataTransfer.setDragImage === 'function') {
      event.dataTransfer.setDragImage(
        preview,
        Math.min(bounds.width / 2, 48),
        Math.min(bounds.height / 2, 48)
      );
    }
  }

  handleNativeDragOver(event) {
    const target = event.target?.closest?.('[data-drag-drop-target]');
    if (!target) return;
    target.classList.add('activity-drop-target');
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = target.dataset.dragDropEffect === 'copy' ? 'copy' : 'move';
    }
  }

  handleNativeDragLeave(event) {
    const target = event.target?.closest?.('[data-drag-drop-target]');
    const relatedTarget = event.relatedTarget;
    if (target && !(relatedTarget instanceof Node && target.contains(relatedTarget))) {
      target.classList.remove('activity-drop-target');
    }
  }

  clearNativeDragFeedback() {
    document.body.classList.remove('activity-drag-active');
    document.querySelectorAll('.activity-drag-source').forEach(source => {
      source.classList.remove('activity-drag-source');
    });
    document.querySelectorAll('.activity-drop-target').forEach(target => {
      target.classList.remove('activity-drop-target');
    });
    document.querySelectorAll('.activity-drag-preview').forEach(preview => preview.remove());
  }

  handleClickAction(event) {
    const target = event.target.closest?.('[data-action]');
    if (!target) return;
    if (target instanceof HTMLAnchorElement) event.preventDefault();
    const previousView = this.currentView;

    switch (target.dataset.action) {
      case 'feedback-speak':
        window.EducationalFeedback.speak(
          target.dataset.feedbackSpeak,
          target.closest('.educational-feedback')?.querySelector('[data-feedback-audio-status]')
        );
        break;
      case 'mascot-toggle': this.toggleMascotCompanion(); break;
      case 'mascot-dismiss': this.dismissMascotCompanion(); break;
      case 'mascot-hint': this.showMascotHint(); break;
      case 'home': this.showRavenAndLlamaHome(); break;
      case 'recipes': this.showRecipeHub(); break;
      case 'science-retry': this.retryScienceQuestion(); break;
      case 'spelling-retry': this.retrySpellingSafariQuestion(); break;
      case 'time-retry-answer': this.retryTimeActivityAnswer(); break;
      case 'money-retry': this.retryMoneyQuestion(); break;
      case 'learning': this.showLearningCentre(); break;
      case 'learning-centre': this.showLearningCentre(); break;
      case 'learning-quests': this.showLearningQuests(); break;
      case 'learning-quest-start': this.startLearningQuestStep(target.dataset.questId); break;
      case 'daily-challenge-start': this.startDailyChallenge(target.dataset.challengeId); break;
      case 'recommendation-start': this.startRecommendedActivity(target.dataset.activityId); break;
      case 'maths-world': this.showMathsWorld(); break;
      case 'history-hub': this.showHistoryHub(); break;
      case 'history-timeline-start': this.startHistoryTimelineActivity(); break;
      case 'history-artifact-start': this.startHistoryArtifactDetective(); break;
      case 'history-artifact-clue': this.revealHistoryArtifactClue(); break;
      case 'history-artifact-evidence': this.selectHistoryArtifactEvidence(Number(target.dataset.clueIndex)); break;
      case 'history-artifact-answer': this.chooseHistoryArtifactAnswer(target.value); break;
      case 'history-artifact-submit': this.submitHistoryArtifactAnswer(); break;
      case 'history-artifact-next': this.advanceHistoryArtifactCase(); break;
      case 'brain-power-hub': this.showBrainPowerHub(); break;
      case 'brain-power-home': this.showBrainPowerHub(); break;
      case 'brain-pattern-start': this.startBrainPowerPattern(target.dataset.difficulty || 'easy'); break;
      case 'brain-pattern-answer': this.submitBrainPowerPatternAnswer(target.dataset.answerValue); break;
      case 'brain-pattern-retry': this.retryBrainPowerPattern(); break;
      case 'brain-memory-start': this.startBrainPowerMemoryMatch(target.dataset.difficulty || 'easy'); break;
      case 'brain-memory-card': this.selectBrainPowerMemoryCard(target.dataset.cardId); break;
      case 'brain-code-start': this.startBrainPowerCodeBreaker(target.dataset.difficulty || 'easy'); break;
      case 'brain-code-submit': this.submitBrainPowerCodeGuess(); break;
      case 'history-event-select': this.selectHistoryEvent(target.dataset.eventId); break;
      case 'history-timeline-place': this.placeSelectedHistoryEvent(Number(target.dataset.positionIndex)); break;
      case 'history-timeline-remove': this.removeHistoryEvent(Number(target.dataset.positionIndex)); break;
      case 'history-timeline-submit': this.submitHistoryTimelineAnswer(); break;
      case 'history-timeline-retry': this.retryHistoryTimeline(); break;
      case 'history-timeline-reset': this.resetHistoryTimeline(); break;
      case 'geography-world': this.showGeographyWorld(); break;
      case 'geography-globe-start': this.startGeographyGlobeTrail(); break;
      case 'geography-globe-clue': this.revealGeographyGlobeClue(); break;
      case 'geography-globe-check': this.checkGeographyGlobeDestination(); break;
      case 'geography-globe-shortlist': this.toggleGeographyTrailShortlist(target.dataset.countryId); break;
      case 'geography-globe-select': this.selectGeographyCountry(target.dataset.countryId); break;
      case 'geography-flag-start': this.startGeographyFlagDetective(); break;
      case 'geography-capital-start': this.startGeographyCapitalCities(); break;
      case 'geography-country-answer': this.answerGeographyCountryQuestion(Number(target.dataset.answerIndex)); break;
      case 'geography-country-retry': this.retryGeographyCountryQuestion(); break;
      case 'geography-country-next': this.advanceGeographyCountryQuestion(); break;
      case 'geography-country-select': this.selectGeographyCountry(target.dataset.countryId); break;
      case 'geography-map-zoom': this.zoomGeographyMap(Number(target.dataset.delta)); break;
      case 'geography-map-reset': this.resetGeographyMapZoom(); break;
      case 'geography-map-fullscreen': void this.toggleGeographyMapFullscreen(); break;
      case 'geography-country-speak': this.speakGeographyCountry(); break;
      case 'maths-topic': this.setMathsWorldTopic(target.dataset.topic); break;
      case 'number-builder-start': this.startNumberBuilder(target.dataset.difficulty); break;
      case 'number-builder-pick': this.pickNumberBuilderTile(Number(target.dataset.value)); break;
      case 'number-builder-remove': this.removeNumberBuilderTile(Number(target.dataset.index)); break;
      case 'number-builder-check': this.submitNumberBuilderAnswer(); break;
      case 'number-builder-retry': this.retryNumberBuilderQuestion(); break;
      case 'number-builder-clear': this.clearNumberBuilderSequence(); break;
      case 'number-builder-next': this.nextNumberBuilderQuestion(); break;
      case 'missing-number-start': this.startMissingNumber(target.dataset.difficulty); break;
      case 'missing-number-select': this.selectMissingNumberAnswer(Number(target.dataset.value)); break;
      case 'missing-number-check': this.submitMissingNumberAnswer(); break;
      case 'missing-number-clear': this.clearMissingNumberSelection(); break;
      case 'missing-number-retry': this.retryMissingNumberQuestion(); break;
      case 'missing-number-next': this.nextMissingNumberQuestion(); break;
      case 'fraction-pizza-start': this.startFractionPizza(target.dataset.difficulty); break;
      case 'fraction-pizza-token': this.placeFractionPizzaToken(Number(target.dataset.token)); break;
      case 'fraction-pizza-slot': this.toggleFractionPizzaSlot(Number(target.dataset.slot)); break;
      case 'fraction-pizza-check': this.submitFractionPizzaAnswer(); break;
      case 'fraction-pizza-clear': this.clearFractionPizza(); break;
      case 'fraction-pizza-retry': this.retryFractionPizzaQuestion(); break;
      case 'fraction-pizza-next': this.nextFractionPizzaQuestion(); break;
      case 'games-hub': this.showGamesHub(); break;
      case 'critter-open': this.showCritterCatch(); break;
      case 'account-open': this.openProfileModal(); break;
      case 'parent-report': void this.showParentOverview(); break;
      case 'dojo': this.showDojoHub(); break;
      case 'times-tables': this.showTimesTables(); break;
      case 'telling-time': this.showTellingTime(); break;
      case 'time-mode': this.startTimeActivity(target.dataset.timeMode); break;
      case 'time-answer': this.answerTimeActivity(target.dataset.answer); break;
      case 'time-submit-clock': this.submitTimeActivityClock(); break;
      case 'time-next': this.advanceTimeActivity(); break;
      case 'time-retry': this.startTimeActivity(this.timeActivity.mode); break;
      case 'time-menu': this.showTellingTime(); break;
      case 'trophy-room': this.showTrophyRoom(); break;
      case 'account-close': this.closeProfileModal(); break;
      case 'account-family-open': void this.showFamilySettings(); break;
      case 'account-avatar-open': this.showAvatarPicker(); break;
      case 'account-avatar-cancel': this.showAccountSettings(); break;
      case 'cosmetic-purchase': void this.purchaseCosmetic(target.dataset.cosmeticId); break;
      case 'cosmetic-equip': void this.equipCosmetic(target.dataset.cosmeticId); break;
      case 'cosmetic-unequip': void this.equipCosmetic(null); break;
      case 'account-mode': this.setAccountMode(target.dataset.mode); break;
      case 'sound-toggle': this.toggleSound(); break;
      case 'account-logout': this.logoutAccount(); break;
      case 'account-delete-show': this.showDeleteAccountConfirmation(); break;
      case 'account-delete-cancel': this.cancelDeleteAccount(); break;
      case 'parent-close': this.closeParentModal(); break;
      case 'parent-tab': this.selectParentDashboardTab(target.dataset.tab); break;
      case 'progress-reset-open': this.showProgressResetConfirmation(); break;
      case 'parent-pin-disable': void this.submitParentPinDisable(); break;
      case 'progress-reset-cancel': this.cancelProgressReset(); break;
      case 'belt-detail': this.showBeltDetails(target.dataset.beltId); break;
      case 'skill-start': this.startSkillGame(target.dataset.beltId, target.dataset.skillId); break;
      case 'arcade-start': this.launchArcade(target.dataset.beltId); break;
      case 'maths-activity-start': this.launchMathsActivity(target.dataset.beltId, target.dataset.activityId); break;
      case 'belt-test': this.startBeltTestGame(target.dataset.beltId, Number(target.dataset.stage)); break;
      case 'prerequisites': this.showPrerequisiteChecklist(target.dataset.beltId); break;
      case 'times-table-start': this.startTimesTable(Number(target.dataset.table)); break;
      case 'times-table-quiz': this.startTimesTableQuiz(target.dataset.allTables === 'true'); break;
      case 'times-table-arcade': this.startTimetableArcade(); break;
      case 'endless-timetables': this.startEndlessTimetables(); break;
      case 'times-table-pick': this.ttPick(Number(target.dataset.id), Number(target.dataset.value)); break;
      case 'times-table-retry': this.ttRetryRound(); break;
      case 'times-table-next': this.ttAdvanceRound(); break;
      case 'game-answer': window.gameEngine.submitAnswer(decodeURIComponent(target.dataset.answer)); break;
      case 'game-balance-add': window.gameEngine.addBalanceTrainingWeight(Number(target.dataset.value)); break;
      case 'game-balance-remove': window.gameEngine.removeBalanceTrainingWeight(Number(target.dataset.index)); break;
      case 'game-balance-clear': window.gameEngine.clearBalanceTrainingWeights(); break;
      case 'game-balance-check': window.gameEngine.checkBalanceTrainingAnswer(); break;
      case 'game-order-pick': window.gameEngine.pickOrderItem(Number(target.dataset.index), decodeURIComponent(target.dataset.value)); break;
      case 'game-exit':
        window.gameEngine.exitGame();
        break;
      case 'endless-retry': window.gameEngine.restartEndless(); break;
      case 'endless-return':
        if (target.dataset.beltId) this.showBeltDetails(target.dataset.beltId);
        else this.showTimesTables();
        break;
      case 'critter-start': this.startCritterCatch(); break;
      case 'critter-hole': this.selectCritterHole(Number(target.dataset.holeIndex)); break;
      case 'science-home': this.showScienceExplorers(); break;
      case 'science-lab': this.showScienceLab(); break;
      case 'solar-system-start': this.startSolarSystemActivity(); break;
      case 'solar-system-select': this.selectSolarSystemPlanet(target.dataset.planetId); break;
      case 'solar-system-place': this.placeSelectedSolarSystemPlanet(Number(target.dataset.orbitIndex)); break;
      case 'solar-system-submit': this.submitSolarSystemAnswer(); break;
      case 'solar-system-restart': this.startSolarSystemActivity(); break;
      case 'plant-life-cycle-start': this.startPlantLifeCycleActivity(); break;
      case 'plant-life-cycle-select': this.selectPlantLifeCycleStage(target.dataset.stageId); break;
      case 'plant-life-cycle-place': this.placeSelectedPlantLifeCycleStage(Number(target.dataset.positionIndex)); break;
      case 'plant-life-cycle-submit': this.submitPlantLifeCycleAnswer(); break;
      case 'plant-life-cycle-restart': this.startPlantLifeCycleActivity(); break;
      case 'food-chains-start': this.startFoodChainsActivity(); break;
      case 'food-chains-select': this.selectFoodChainOrganism(target.dataset.organismId); break;
      case 'food-chains-place': this.placeSelectedFoodChainOrganism(Number(target.dataset.positionIndex)); break;
      case 'food-chains-submit': this.submitFoodChainAnswer(); break;
      case 'food-chains-next': this.nextFoodChain(); break;
      case 'food-chains-clear': this.clearFoodChain(); break;
      case 'food-chains-restart': this.startFoodChainsActivity(); break;
      case 'virtual-lab-start': this.startVirtualLabActivity(); break;
      case 'virtual-lab-investigate': this.startVirtualLabInvestigation(); break;
      case 'virtual-lab-predict': this.predictVirtualLabInvestigation(target.dataset.prediction); break;
      case 'virtual-lab-investigation-step': this.advanceVirtualLabInvestigation(); break;
      case 'virtual-lab-investigation-select': this.selectVirtualLabInvestigationMaterial(target.dataset.investigationMaterial); break;
      case 'virtual-lab-investigation-place': this.placeSelectedVirtualLabInvestigationMaterial(); break;
      case 'virtual-lab-explore': this.exitVirtualLabInvestigation(); break;
      case 'virtual-lab-select': this.selectVirtualLabMaterial(target.dataset.materialId); break;
      case 'virtual-lab-place': this.placeSelectedVirtualLabMaterial(Number(target.dataset.slotIndex)); break;
      case 'virtual-lab-run': this.runVirtualLabSimulation(); break;
      case 'virtual-lab-reset': this.resetVirtualLabWorkspace(); break;
      case 'ecosystem-sandbox-start': this.showScienceEcosystemSandbox(); break;
      case 'ecosystem-sandbox-adjust': this.adjustScienceEcosystemPopulation(target.dataset.speciesId, Number(target.dataset.delta)); break;
      case 'ecosystem-sandbox-next-day': this.advanceScienceEcosystemDay(); break;
      case 'ecosystem-sandbox-reset': this.resetScienceEcosystemSandbox(); break;
      case 'ecosystem-sandbox-save': this.saveScienceEcosystemSnapshot(); break;
      case 'ecosystem-sandbox-clear-snapshot': this.clearScienceEcosystemSnapshot(); break;
      case 'thermal-chamber-start': this.startThermalChamber(); break;
      case 'thermal-chamber-temperature': this.setThermalChamberTemperature(Number(target.value)); break;
      case 'thermal-chamber-adjust': this.adjustThermalChamberTemperature(Number(target.dataset.delta)); break;
      case 'thermal-chamber-lid': this.toggleThermalChamberLid(); break;
      case 'science-start': this.startScienceMission(target.dataset.missionId, target.dataset.difficulty); break;
      case 'science-answer': this.answerScienceQuestion(Number(target.dataset.index)); break;
      case 'science-continue': this.continueScienceMission(); break;
      case 'money-home': this.showMoneyActivity(); break;
      case 'money-start': this.startMoneyGame(target.dataset.activityId, target.dataset.difficulty); break;
      case 'money-answer': this.answerMoneyQuestion(Number(target.dataset.answer)); break;
      case 'money-coin': this.addMoneyCoin(Number(target.dataset.value)); break;
      case 'money-undo': this.undoMoneyCoin(); break;
      case 'money-clear': this.clearMoneyCoins(); break;
      case 'money-submit': this.submitMoneyAmount(); break;
      case 'money-next': this.nextMoneyQuestion(); break;
      case 'life-skills-party': this.startPartyPlanner(); break;
      case 'party-plan-quantity': this.adjustPartyPlannerQuantity(target.dataset.itemId, Number(target.dataset.delta)); break;
      case 'party-plan-submit': this.submitPartyPlan(); break;
      case 'party-plan-reset': this.resetPartyPlan(); break;
      case 'word-builder-start': this.startWordBuilder(target.dataset.difficulty); break;
      case 'spelling-pronunciation': this.speakSpellingSafariWord(); break;
      case 'spelling-home': this.showSpellingSafari(); break;
      case 'spelling-start': this.startSpellingSafari(target.dataset.activityId, target.dataset.difficulty); break;
      case 'spell-it-open': this.showSpellItLists(); break;
      case 'spell-it-start': void this.startSpellIt(target.dataset.listId); break;
      case 'spell-it-pronunciation': this.speakSpellItWord(); break;
      case 'spell-it-retry': this.retrySpellItQuestion(); break;
      case 'spell-it-next': this.nextSpellItQuestion(); break;
      case 'spelling-list-edit': this.editSpellingList(target.dataset.listId); break;
      case 'spelling-list-delete': void this.deleteSpellingList(target.dataset.listId); break;
      case 'spelling-list-active': void this.setActiveSpellingList(target.dataset.listId); break;
      case 'spelling-list-cancel': this.cancelSpellingListEdit(); break;
      case 'spelling-letter': this.pickSpellingSafariLetter(Number(target.dataset.index)); break;
      case 'spelling-clear': this.clearSpellingSafariLetters(); break;
      case 'spelling-remove-letter': this.removeSpellingSafariLetter(Number(target.dataset.position)); break;
      case 'spelling-check-word': this.checkSpellingSafariScramble(); break;
      case 'spelling-answer': this.submitSpellingSafariAnswer(decodeURIComponent(target.dataset.answer)); break;
      case 'spelling-next': this.nextSpellingSafariQuestion(); break;
      case 'science-home': this.showScienceExplorers(); break;
      case 'science-start': this.startScienceMission(target.dataset.missionId); break;
      case 'science-answer': this.answerScienceQuestion(Number(target.dataset.index)); break;
      case 'science-continue': this.continueScienceMission(); break;
      case 'spelling-home': this.showSpellingSafari(); break;
      case 'spelling-start': this.startSpellingSafari(target.dataset.activityId); break;
      case 'spelling-letter': this.pickSpellingSafariLetter(Number(target.dataset.index)); break;
      case 'spelling-clear': this.clearSpellingSafariLetters(); break;
      case 'spelling-answer': this.submitSpellingSafariAnswer(decodeURIComponent(target.dataset.answer)); break;
      case 'spelling-next': this.nextSpellingSafariQuestion(); break;
      case 'endless-belt-test': this.startEndlessBeltTest(target.dataset.beltId); break;
      case 'training-retry': window.gameEngine.startTraining(target.dataset.beltId, target.dataset.skillId); break;
      case 'training-return': this.showBeltDetails(target.dataset.beltId); break;
      case 'quiz-retry': window.gameEngine.startBeltTest(target.dataset.beltId, Number(target.dataset.stage)); break;
      case 'quiz-return': this.showBeltDetails(target.dataset.beltId); break;
      case 'quiz-next-belt': this.showDojoHub(); break;
      case 'print-certificate': window.print(); break;
      case 'arcade-exit':
        window.arcadeEngine.stopGame();
        this.showBeltDetails(target.dataset.beltId);
        break;
      case 'arcade-potion': window.arcadeEngine.tapPotion(Number(target.dataset.id)); break;
      case 'arcade-jump': window.arcadeEngine.triggerJump(); break;
      case 'arcade-move-left': window.arcadeEngine.moveShipLeft(); break;
      case 'arcade-fire': window.arcadeEngine.fireBullet(); break;
      case 'arcade-move-right': window.arcadeEngine.moveShipRight(); break;
      case 'arcade-gem': window.arcadeEngine.tapGem(Number(target.dataset.index)); break;
      case 'arcade-turret': window.arcadeEngine.fireTurret(Number(target.dataset.value)); break;
      case 'arcade-maths-answer': window.arcadeEngine.answerMathsActivity(decodeURIComponent(target.dataset.value)); break;
      case 'arcade-balance-add': window.arcadeEngine.addBalanceScaleWeight(Number(target.dataset.value)); break;
      case 'arcade-balance-remove': window.arcadeEngine.removeBalanceScaleWeight(Number(target.dataset.index)); break;
      case 'arcade-balance-clear': window.arcadeEngine.clearBalanceScaleWeights(); break;
      case 'arcade-balance-undo': window.arcadeEngine.undoBalanceScaleChange(); break;
      case 'arcade-balance-check': window.arcadeEngine.checkBalanceScale(); break;
      case 'arcade-maths-order': window.arcadeEngine.pickMathsOrderItem(Number(target.dataset.index), decodeURIComponent(target.dataset.value)); break;
      case 'arcade-maths-model-next': window.arcadeEngine.advanceNumberModelRound(); break;
      case 'arcade-maths-cell': window.arcadeEngine.toggleMathsActivityCell(Number(target.dataset.index)); break;
      case 'arcade-maths-submit': window.arcadeEngine.submitMathsActivity(); break;
      case 'arcade-maths-clear': window.arcadeEngine.clearMathsActivitySelection(); break;
      case 'arcade-maths-pair': window.arcadeEngine.selectMathsPair(target.dataset.side, Number(target.dataset.index)); break;
      case 'arcade-maths-object': window.arcadeEngine.movePartitionObject(Number(target.dataset.index)); break;
      case 'arcade-retry': window.arcadeEngine[target.dataset.game](target.dataset.container); break;
      case 'arcade-return': this.showBeltDetails(target.dataset.beltId); break;
      case 'timetable-exit': this.showTimesTables(); break;
    }

    if (this.currentView !== previousView) window.scrollTo?.(0, 0);
  }

  handleSubmitAction(event) {
    switch (event.target.dataset.submitAction) {
      case 'account-auth': this.submitAccountForm(event); break;
      case 'account-avatar': this.changeAvatarSubmit(event); break;
      case 'account-password': this.changePasswordSubmit(event); break;
      case 'account-delete': this.deleteAccount(event); break;
      case 'parent-access': void this.submitParentAccess(event); break;
      case 'parent-pin': void this.submitParentPin(event); break;
      case 'progress-reset': void this.resetLearningProgress(event); break;
      case 'spelling-list-save':
        event.preventDefault();
        void this.saveSpellingList(event);
        break;
      case 'spell-it-answer':
        event.preventDefault();
        this.submitSpellItAnswer(event.target.elements.answer.value);
        break;
      case 'game-answer':
        event.preventDefault();
        window.gameEngine.submitAnswer(event.target.elements.answer.value);
        break;
      case 'arcade-maths-answer':
        event.preventDefault();
        window.arcadeEngine.answerMathsActivity(event.target.elements.answer.value);
        break;
      case 'arcade-maths-stage':
        event.preventDefault();
        window.arcadeEngine.submitNumberModelStage(event.target.elements.answer.value);
        break;
      case 'arcade-maths-bodmas':
        event.preventDefault();
        window.arcadeEngine.submitBodmasExpression(event.target.elements.expression.value);
        break;
    }
  }

  handleChangeAction(event) {
    if (event.target.dataset.action === 'theme-select') {
      this.setTheme(event.target.value, { persistGuest: event.target.id !== 'account-theme' });
    }
    if (event.target.dataset.action === 'practice-timing-preference') void this.savePracticeTimingPreference(event.target.value);
    if (event.target.dataset.action === 'audio-preference') void this.saveAudioPreference(event.target.checked);
    if (event.target.dataset.action === 'dyslexia-friendly-preference') {
      void this.saveDyslexiaFriendlyPreference(event.target.checked);
    }
    if (event.target.dataset.action === 'speech-rate-preference') {
      void this.saveSpeechRatePreference(Number(event.target.value) / 100);
    }
    if (event.target.dataset.action === 'parent-analytics-range') {
      const rangeDays = Number(event.target.value);
      if ([7, 30, 90].includes(rangeDays)) {
        this.parentAnalyticsRangeDays = rangeDays;
        this.renderParentAnalytics(rangeDays);
      }
    }
    if (event.target.dataset.action === 'ecosystem-sandbox-prediction') {
      this.setScienceEcosystemPrediction(event.target.dataset.field, event.target.value);
    }
    if (event.target.dataset.action === 'geography-country-picker') {
      this.selectGeographyCountry(event.target.value);
    }
    if (event.target.dataset.action === 'school-year-select') {
      const schoolYear = Number(event.target.value);
      if (ProfileManager.isValidSchoolYear(schoolYear)) {
        void this.saveLearningPreferences({ ...ProfileManager.getActiveProfile(), schoolYear });
      }
    }
    if (event.target.dataset.action === 'subject-year-select') {
      const profile = ProfileManager.getActiveProfile();
      const subject = event.target.dataset.subject;
      if (!ProfileManager.SUBJECTS.some(item => item.id === subject)) return;
      const subjectYears = { ...profile.subjectYears };
      if (event.target.value === '') delete subjectYears[subject];
      else {
        const year = Number(event.target.value);
        if (!ProfileManager.isValidSchoolYear(year)) return;
        subjectYears[subject] = year;
      }
      void this.saveLearningPreferences({ ...profile, subjectYears });
    }
    if (event.target.dataset.action === 'brain-code-color') {
      this.selectBrainPowerCodeColor(Number(event.target.dataset.positionIndex), event.target.value);
    }
    if (event.target.name === 'account_avatar') this.updateAvatarSaveButton();
  }

  handleInputAction(event) {
    if (event.target.dataset.action !== 'speech-rate-preference') return;
    const output = document.getElementById('parent-speech-rate-value');
    if (output) output.textContent = `${event.target.value}% speed`;
  }

  getDialogFocusableElements(dialog) {
    return Array.from(dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(element => element.getClientRects().length > 0);
  }

  openDialog(modal) {
    this.dialogFocusReturn.set(modal, document.activeElement);
    modal.classList.remove('hidden');
    const dialog = modal.querySelector('[role="dialog"]') || modal;
    const focusable = this.getDialogFocusableElements(dialog);
    (focusable[0] || dialog).focus();
  }

  closeDialog(modal) {
    modal.classList.add('hidden');
    const previousFocus = this.dialogFocusReturn.get(modal);
    this.dialogFocusReturn.delete(modal);
    if (previousFocus?.isConnected && !previousFocus.closest('.hidden')) previousFocus.focus();
  }

  handleDialogKeydown(event) {
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'))
      .filter(dialog => !dialog.closest('.hidden'));
    const dialog = dialogs[dialogs.length - 1];
    if (!dialog) return;

    if (event.target?.getAttribute('role') === 'tab' &&
      event.target.closest('[aria-label="Parent dashboard sections"]')) {
      const tabs = Array.from(dialog.querySelectorAll('[role="tab"]'));
      const currentIndex = tabs.indexOf(event.target);
      const nextIndex = event.key === 'ArrowRight' ? (currentIndex + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (currentIndex - 1 + tabs.length) % tabs.length
          : event.key === 'Home' ? 0
            : event.key === 'End' ? tabs.length - 1
              : -1;
      if (nextIndex >= 0) {
        event.preventDefault();
        const nextTab = tabs[nextIndex];
        this.selectParentDashboardTab(nextTab.dataset.tab);
        nextTab.focus();
        return;
      }
    }

    const modal = dialog.closest('#profile-modal, #parent-modal');
    if (event.key === 'Escape') {
      event.preventDefault();
      if (modal?.id === 'profile-modal') this.closeProfileModal();
      else if (modal?.id === 'parent-modal') this.closeParentModal();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = this.getDialogFocusableElements(dialog);
    if (!focusable.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  updateHeader() {
    const profile = ProfileManager.getActiveProfile();
    const brandLogoEl = document.getElementById('header-brand-logo');
    const nameEl = document.getElementById('header-profile-name');
    const avatarEl = document.getElementById('header-profile-avatar');
    const starsEl = document.getElementById('header-stars-count');
    const soundBtn = document.getElementById('header-sound-btn');
    const accountButton = document.querySelector('header button[title="Account"]');
    const statusBanner = document.getElementById('account-status-banner');
    const statusMessage = document.getElementById('account-status-message');
    const statusAction = document.getElementById('account-status-action');
    const subBadge = document.getElementById('header-sub-badge');
    const homeBtn = document.getElementById('nav-btn-home');
    const learningBtn = document.getElementById('nav-btn-learning');
    const gamesBtn = document.getElementById('nav-btn-games');
    const recipesBtn = document.getElementById('nav-btn-recipes');

    if (nameEl) nameEl.textContent = ProfileManager.account?.username || 'Guest';
    if (accountButton) accountButton.title = ProfileManager.isAuthenticated() ? 'Account settings' : 'Sign in or create an account';
    if (brandLogoEl) {
      const brandLogos = {
        home: 'assets/raven-llama-home-logo.png',
        'learning-centre': 'assets/Raven%26Llama_Learning%20Centre.jpg',
        recipes: 'assets/nest-kitchen-new.png',
        games: 'assets/Raven%26Llama_Gaming%20Hub.jpg',
        'critter-catch': 'assets/Raven%26Llama_Gaming%20Hub.jpg',
        creative: 'assets/Raven%26Llama_Creative%20Hub.jpg'
      };
      brandLogoEl.src = brandLogos[this.currentView] || brandLogos['learning-centre'];
      brandLogoEl.classList.toggle('is-hub-mark', this.currentView !== 'home');
    }
    if (avatarEl) {
      const avatar = profile?.avatar || ProfileManager.getAvatar('raven');
      const cosmetic = window.CosmeticShop?.get(profile?.equippedCosmetic);
      avatarEl.innerHTML = renderAvatarArtwork(avatar);
      avatarEl.dataset.cosmetic = cosmetic?.id || '';
      avatarEl.className = `site-account-button__avatar w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs sm:text-sm shadow ${avatar.image ? '' : avatar.color} ${cosmetic?.frameClass || ''}`;
    }
    if (starsEl) starsEl.textContent = profile?.stars || 0;
    if (statusBanner && statusMessage) {
      const notice = ProfileManager.lastSaveError || (!ProfileManager.isAuthenticated()
        ? ProfileManager.accountServiceAvailable
          ? 'Guest mode: progress will not be saved after this visit.'
          : 'Account service is unavailable. Guest progress will not be saved.'
        : '');
      statusMessage.textContent = notice;
      statusBanner.classList.toggle('hidden', !notice);
      if (statusAction) statusAction.textContent = ProfileManager.isAuthenticated() ? 'Account settings' : 'Sign in';
    }
    if (soundBtn) {
      const isMuted = window.soundFX?.isMuted();
      soundBtn.innerHTML = isMuted ? '🔇' : '🔊';
    }

    // Dynamic header subtitle: Only show a badge within a hub or dojo.
    if (subBadge) {
      if (this.currentView === 'home') {
        subBadge.classList.add('hidden');
      } else if (this.currentView === 'recipes') {
        subBadge.textContent = 'The Nest Kitchen';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'learning-centre') {
        subBadge.textContent = 'Learning';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'maths-world') {
        subBadge.textContent = 'Maths World';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'history-discovery' || this.currentView === 'history-timeline' || this.currentView === 'history-artifact-detective') {
        subBadge.textContent = 'History & Discovery';
        subBadge.classList.remove('hidden');
      } else if (['brain-power', 'brain-power-pattern', 'brain-power-memory', 'brain-power-code'].includes(this.currentView)) {
        subBadge.textContent = 'Brain Power';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'life-skills-party') {
        subBadge.textContent = 'Life Skills';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'geography-world') {
        subBadge.textContent = 'Geography & The World';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'games' || this.currentView === 'critter-catch') {
        subBadge.textContent = 'Games';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'dojo' || this.currentView === 'belt_detail') {
        subBadge.textContent = 'Maths Dojo';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'timetables') {
        subBadge.textContent = 'Times Tables';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'science') {
        subBadge.textContent = 'Science Explorers';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'science-lab' ||
        this.currentView === 'science-solar-system' ||
        this.currentView === 'science-plant-life-cycle' ||
        this.currentView === 'science-food-chains' ||
        this.currentView === 'science-virtual-lab' ||
        this.currentView === 'science-ecosystem') {
        subBadge.textContent = 'Science Lab';
        subBadge.classList.remove('hidden');
      } else if (this.currentView === 'spelling') {
        subBadge.textContent = 'Spelling & Words';
        subBadge.classList.remove('hidden');
      } else {
        subBadge.classList.add('hidden');
      }
    }

    if (homeBtn && learningBtn && gamesBtn && recipesBtn) {
      const activeView = this.currentView === 'games' || this.currentView === 'critter-catch'
        ? gamesBtn
        : this.currentView === 'recipes'
          ? recipesBtn
          : this.currentView === 'home'
          ? homeBtn
          : learningBtn;
      [homeBtn, learningBtn, gamesBtn, recipesBtn].forEach(button => {
        const isActive = button === activeView;
        button.classList.toggle('is-active', isActive);
        if (isActive) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
    }
  }

  toggleSound() {
    const isMuted = window.soundFX?.toggleMute();
    if (isMuted) window.SpellingPronunciation?.cancel();
    const soundBtn = document.getElementById('header-sound-btn');
    if (soundBtn) soundBtn.innerHTML = isMuted ? '🔇' : '🔊';
  }

  setTheme(theme, options) {
    return ProfileManager.setTheme(theme, options);
  }

  refreshCurrentView() {
    this.updateHeader();
    if (this.currentView === 'home') {
      this.showRavenAndLlamaHome();
    } else if (this.currentView === 'learning-centre') {
      this.showLearningCentre();
    } else if (this.currentView === 'recipes') {
      this.showRecipeHub();
    } else if (this.currentView === 'games') {
      this.showGamesHub();
    } else if (this.currentView === 'critter-catch') {
      this.showCritterCatch();
    } else if (this.currentView === 'dojo') {
      this.showDojoHub();
    } else if (this.currentView === 'belt_detail' && this.selectedBeltId) {
      this.showBeltDetails(this.selectedBeltId);
    } else if (this.currentView === 'timetables') {
      this.showTimesTables();
    } else if (this.currentView === 'science') {
      this.showScienceExplorers();
    } else if (this.currentView === 'science-lab') {
      this.showScienceLab();
    } else if (this.currentView === 'history-discovery') {
      this.showHistoryHub();
    } else if (this.currentView === 'history-timeline' && this.historyTimelineGame) {
      this.renderHistoryTimelineActivity();
    } else if (this.currentView === 'history-artifact-detective' && this.historyArtifactGame) {
      this.renderHistoryArtifactDetective();
    } else if (this.currentView === 'brain-power') {
      this.showBrainPowerHub();
    } else if (this.currentView === 'brain-power-pattern' && this.brainPowerPatternGame) {
      this.renderBrainPowerPattern();
    } else if (this.currentView === 'brain-power-memory' && this.brainPowerMemoryGame) {
      this.renderBrainPowerMemory();
    } else if (this.currentView === 'brain-power-code' && this.brainPowerCodeGame) {
      this.renderBrainPowerCodeBreaker();
    } else if (this.currentView === 'life-skills-party' && this.partyPlannerGame) {
      this.renderPartyPlanner();
    } else if (this.currentView === 'geography-world') {
      this.showGeographyWorld();
    } else if (this.currentView === 'science-solar-system' && this.solarSystemGame) {
      this.renderSolarSystemActivity();
    } else if (this.currentView === 'science-plant-life-cycle' && this.plantLifeCycleGame) {
      this.renderPlantLifeCycleActivity();
    } else if (this.currentView === 'science-food-chains' && this.foodChainsGame) {
      this.renderFoodChainsActivity();
    } else if (this.currentView === 'science-virtual-lab' && this.virtualLabGame) {
      this.renderVirtualLabActivity();
    } else if (this.currentView === 'science-ecosystem' && this.ecosystemSandboxGame) {
      this.renderScienceEcosystemSandbox();
    } else if (this.currentView === 'trophy') {
      this.showTrophyRoom();
    } else if (this.currentView === 'spelling') {
      this.showSpellingSafari();
    }
  }

  showPortal() {
    return this.showRavenAndLlamaHome();
  }

  // =========================================================================
  // LEVEL 1: OVERARCHING "RAVEN & LLAMA" PAGE (THE MAIN FLAGSHIP HOME)
  // =========================================================================


  // =========================================================================
  // LEVEL 2: "RAVEN & LLAMA LEARNING" SUB-PAGE
  // =========================================================================


  // =========================================================================
  // LEVEL 3: MATHS MASTERS DOJO (BELT HUB)
  // =========================================================================


  // =========================================================================
  // LEVEL 3: BELT DETAILS & EXAMS
  // =========================================================================




  // =========================================================================
  // LEVEL 3: TIMES TABLES DOJO
  // =========================================================================










  // =========================================================================
  // ARCADE & TRAINING QUIZ RUNNERS
  // =========================================================================






  // =========================================================================
  // TROPHY ROOM
  // =========================================================================
  showTrophyRoom() {
    this.currentView = 'trophy';
    const main = document.getElementById('app-main');
    if (!main) return;
    main.dataset.page = 'trophy';

    const profile = ProfileManager.getActiveProfile();
    const passedBelts = profile?.passedBelts || [];
    const certificates = profile?.certificates || [];
    const earnedBadgeIds = new Set(profile?.earnedBadges || []);
    const badgeCatalog = window.AchievementBadges?.catalog || [];
    const badgesHtml = badgeCatalog.map(badge => {
      const earned = earnedBadgeIds.has(badge.id);
      return `
        <article role="listitem" data-badge-id="${escapeHtml(badge.id)}" aria-label="${escapeHtml(badge.name)}: ${earned ? 'earned' : 'locked'}"
          class="rounded-2xl border ${earned ? 'border-emerald-500/60 bg-emerald-950/30' : 'border-slate-700 bg-slate-950/40'} p-4">
          <div class="flex items-start gap-3">
            <span aria-hidden="true" class="text-3xl">${escapeHtml(badge.icon)}</span>
            <div>
              <h4 class="font-ninja text-base font-bold text-white">${escapeHtml(badge.name)}</h4>
              <p class="mt-1 text-sm text-slate-300">${escapeHtml(badge.description)}</p>
              <p class="mt-2 text-xs ${earned ? 'text-emerald-300' : 'text-slate-300'}">
                <strong>${earned ? 'Earned' : 'Locked'}.</strong> ${escapeHtml(badge.criteria)}
              </p>
            </div>
          </div>
        </article>
      `;
    }).join('');

    let certificatesHtml = certificates.length === 0
      ? `<div class="text-center p-8 bg-slate-900/60 rounded-2xl border border-slate-800 text-slate-400">
           <div class="text-3xl mb-2">📜</div>
           <p class="text-sm">No Grand Master certificates earned yet.</p>
           <p class="text-xs text-slate-500 mt-1">Master all component skills to 10/10 and pass all three belt quizzes to earn certificates!</p>
         </div>`
      : certificates.map(c => `
        <div class="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 flex items-center justify-between shadow-lg">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400 flex items-center justify-center text-2xl">
              📜
            </div>
            <div>
              <h4 class="font-ninja text-lg text-yellow-300 font-bold">${escapeHtml(c.beltName)} Mastery</h4>
              <div class="text-xs text-slate-400">Awarded on ${escapeHtml(c.date)} • Score: ${escapeHtml(c.score)}</div>
            </div>
          </div>
          <span class="text-xs bg-emerald-950 text-emerald-300 border border-emerald-600 px-3 py-1 rounded-full font-bold">
            GRADUATED 🏆
          </span>
        </div>
      `).join('');

    main.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-6">
        <div class="flex items-center justify-between mb-6">
          <button data-action="learning-centre" class="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 transition font-bold group">
            <span class="group-hover:-translate-x-1 transition-transform">←</span>
            <span>Back to ${window.brandWordmark()} Learning Centre</span>
          </button>
          <button data-action="home" class="text-xs text-slate-400 hover:text-white">
            🏠 ${window.brandWordmark()} Home
          </button>
        </div>

        <div class="bg-slate-900 border-2 border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl mb-8">
          <div class="flex items-center gap-4 mb-6">
            <div class="w-16 h-16 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-3xl shadow-lg">
              🏆
            </div>
            <div>
              <h1 class="font-ninja text-3xl text-white font-bold">${profile?.name || 'Explorer'}'s Trophy Hall</h1>
              <p class="text-slate-400 text-sm">Total Stars: <span class="text-yellow-400 font-bold">${profile?.stars || 0} ⭐</span> • Belts Graduated: <span class="text-emerald-400 font-bold">${passedBelts.length} / 7</span></p>
            </div>
          </div>

          <h3 class="font-ninja text-lg text-yellow-400 font-bold mb-3">Belt Graduation Shelf:</h3>
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
            ${BELTS_DATA.map(belt => {
              const hasPassed = passedBelts.includes(belt.id);
              return `
                <div class="p-3 rounded-2xl text-center border ${hasPassed ? 'border-amber-400 bg-slate-800' : 'border-slate-800 bg-slate-950/40 opacity-40'}">
                  <div class="w-10 h-10 mx-auto rounded-xl ${belt.ribbonClass} flex items-center justify-center text-xl shadow mb-2">
                    🥋
                  </div>
                  <div class="font-ninja text-xs font-bold text-white truncate">${belt.name.replace(' Belt', '')}</div>
                  <div class="text-[10px] mt-1 ${hasPassed ? 'text-emerald-400 font-bold' : 'text-slate-500'}">
                    ${hasPassed ? 'PASSED 🏆' : 'LOCKED'}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <h3 class="font-ninja text-lg text-yellow-400 font-bold mb-3">Achievement Badges:</h3>
          <div role="list" aria-label="Achievement badges" class="grid gap-3 sm:grid-cols-2 mb-8">
            ${badgesHtml}
          </div>

          <h3 class="font-ninja text-lg text-yellow-400 font-bold mb-3">Earned Certificates:</h3>
          <div class="flex flex-col gap-3">
            ${certificatesHtml}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // CROSS-DEVICE LEARNER SELECTOR / CREATOR
  // =========================================================================
  openProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    const authenticated = ProfileManager.isAuthenticated();
    const guestPanel = document.getElementById('account-guest-panel');
    const signedInPanel = document.getElementById('account-signed-in-panel');
    const description = document.getElementById('account-modal-description');
    const username = document.getElementById('account-username-display');
    const serviceWarning = document.getElementById('account-service-warning');
    const message = document.getElementById('account-message');
    const themeSelect = document.getElementById('account-theme');
    const guestThemeSelect = document.getElementById('guest-theme');
    const profile = ProfileManager.getActiveProfile();
    const avatarPicker = document.getElementById('account-avatar-picker');
    const settingsView = document.getElementById('account-settings-view');
    document.getElementById('account-family-view')?.classList.add('hidden');
    this.renderCosmeticShop(profile);
    if (guestPanel) guestPanel.classList.toggle('hidden', authenticated);
    if (signedInPanel) signedInPanel.classList.toggle('hidden', !authenticated);
    if (description) description.textContent = authenticated
      ? 'Manage your family, password, and account settings.'
      : 'Sign in to save progress across your devices.';
    if (username) username.textContent = ProfileManager.account?.username || '';
    if (themeSelect) themeSelect.value = profile.theme;
    if (guestThemeSelect) guestThemeSelect.value = profile.theme;
    if (authenticated) this.renderLearningPreferences(profile);
    if (avatarPicker) avatarPicker.classList.add('hidden');
    if (settingsView) settingsView.classList.remove('hidden');
    if (serviceWarning) serviceWarning.classList.toggle('hidden', ProfileManager.accountServiceAvailable);
    if (message) {
      message.textContent = '';
      message.classList.add('hidden');
    }
    if (authenticated) this.renderAvatarOptions();
    else {
      this.setAccountMode('login');
      document.getElementById('account-avatar-form')?.reset();
    }
    this.openDialog(modal);
    if (this.pendingFamilyInvite) {
      if (authenticated) void this.showFamilySettings();
      else this.setAccountMessage('Sign in or create an account to accept your family invitation.', false);
    }
  }

  renderLearningPreferences(profile) {
    const schoolYearSelect = document.getElementById('profile-school-year');
    const subjectSelectors = document.getElementById('subject-year-selectors');
    if (!schoolYearSelect || !subjectSelectors) return;

    const options = ProfileManager.SCHOOL_YEAR_LEVELS.map(level =>
      `<option value="${level.value}">${escapeHtml(level.label)}</option>`
    ).join('');
    schoolYearSelect.innerHTML = options;
    schoolYearSelect.value = String(profile.schoolYear);
    const globalYearLabel = ProfileManager.getSchoolYearLabel(profile.schoolYear);
    subjectSelectors.innerHTML = ProfileManager.SUBJECTS.map(subject => `
      <div>
        <label for="subject-year-${subject.id}" class="block text-xs text-zinc-300 mb-1">${escapeHtml(subject.label)}</label>
        <select id="subject-year-${subject.id}" data-action="subject-year-select" data-subject="${subject.id}"
                class="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-cyan-400 text-sm">
          <option value="">Use global default (${escapeHtml(globalYearLabel)})</option>
          ${options}
        </select>
      </div>
    `).join('');
    for (const subject of ProfileManager.SUBJECTS) {
      const select = document.getElementById(`subject-year-${subject.id}`);
      if (select && Object.hasOwn(profile.subjectYears, subject.id)) {
        select.value = String(profile.subjectYears[subject.id]);
      }
    }
  }

  async saveLearningPreferences(profile) {
    const saved = await ProfileManager.updateProfile(profile);
    const activeElementId = document.activeElement?.id;
    this.renderLearningPreferences(ProfileManager.getActiveProfile());
    document.getElementById(activeElementId)?.focus();
    const status = document.getElementById('parent-settings-status');
    if (status) status.textContent = saved
      ? 'Learning preferences saved to this account.'
      : ProfileManager.isAuthenticated()
        ? ProfileManager.lastSaveError || 'Unable to save learning preferences.'
        : 'Learning preferences apply for this guest visit only.';
  }

  async saveAudioPreference(enabled) {
    const profile = { ...ProfileManager.getActiveProfile(), soundEnabled: enabled };
    window.soundFX?.setMuted(!enabled);
    const saved = await ProfileManager.updateProfile(profile);
    const status = document.getElementById('parent-settings-status');
    if (status) status.textContent = saved
      ? 'Sound preference saved to this account.'
      : ProfileManager.isAuthenticated()
        ? ProfileManager.lastSaveError || 'Unable to save the sound preference.'
        : 'Sound preference applies for this guest visit only.';
    const checkbox = document.getElementById('parent-sound-enabled');
    if (checkbox) checkbox.checked = ProfileManager.getActiveProfile().soundEnabled;
  }

  async saveSpeechRatePreference(speechRate) {
    if (!Number.isFinite(speechRate) || speechRate < 0.75 || speechRate > 1.25) return false;
    const profile = { ...ProfileManager.getActiveProfile(), speechRate };
    const saved = await ProfileManager.updateProfile(profile);
    const activeRate = ProfileManager.getActiveProfile().speechRate;
    const slider = document.getElementById('parent-speech-rate');
    if (slider) slider.value = String(Math.round(activeRate * 100));
    const output = document.getElementById('parent-speech-rate-value');
    if (output) output.textContent = `${Math.round(activeRate * 100)}% speed`;
    const status = document.getElementById('parent-settings-status');
    if (status) status.textContent = saved
      ? 'Spoken audio speed saved to this account.'
      : ProfileManager.isAuthenticated()
        ? ProfileManager.lastSaveError || 'Unable to save spoken audio speed.'
        : 'Spoken audio speed applies for this guest visit only.';
    return saved;
  }

  async savePracticeTimingPreference(practiceTiming) {
    if (!['standard', 'relaxed'].includes(practiceTiming)) return false;
    const saved = await ProfileManager.updateProfile({ ...ProfileManager.getActiveProfile(), practiceTiming });
    const control = document.getElementById('parent-practice-timing');
    if (control) control.value = ProfileManager.getActiveProfile().practiceTiming;
    const status = document.getElementById('parent-settings-status');
    if (status) status.textContent = saved ? 'Practice timing saved to this account.'
      : ProfileManager.isAuthenticated() ? ProfileManager.lastSaveError || 'Unable to save practice timing.'
      : 'Practice timing applies for this guest visit only.';
    return saved;
  }

  async saveDyslexiaFriendlyPreference(enabled) {
    const profile = { ...ProfileManager.getActiveProfile(), dyslexiaFriendly: enabled === true };
    const saved = await ProfileManager.updateProfile(profile);
    const activePreference = ProfileManager.getActiveProfile().dyslexiaFriendly;
    const checkbox = document.getElementById('parent-dyslexia-friendly');
    if (checkbox) checkbox.checked = activePreference;
    const status = document.getElementById('parent-settings-status');
    if (status) status.textContent = saved
      ? 'Reading preference saved to this account.'
      : ProfileManager.isAuthenticated()
        ? ProfileManager.lastSaveError || 'Unable to save the reading preference.'
        : 'Reading preference applies for this guest visit only.';
    return saved;
  }

  selectParentDashboardTab(tab) {
    if (!['progress', 'settings'].includes(tab)) return false;
    const isSettings = tab === 'settings';
    const progressTab = document.getElementById('parent-tab-progress');
    const settingsTab = document.getElementById('parent-tab-settings');
    const progressPanel = document.getElementById('parent-dashboard-report-panel');
    const settingsPanel = document.getElementById('parent-dashboard-settings-panel');
    if (!progressTab || !settingsTab || !progressPanel || !settingsPanel) return false;
    progressTab.setAttribute('aria-selected', String(!isSettings));
    settingsTab.setAttribute('aria-selected', String(isSettings));
    progressTab.tabIndex = isSettings ? -1 : 0;
    settingsTab.tabIndex = isSettings ? 0 : -1;
    progressTab.classList.toggle('bg-cyan-800', !isSettings);
    progressTab.classList.toggle('text-white', !isSettings);
    progressTab.classList.toggle('bg-slate-800', isSettings);
    progressTab.classList.toggle('text-slate-200', isSettings);
    settingsTab.classList.toggle('bg-cyan-800', isSettings);
    settingsTab.classList.toggle('text-white', isSettings);
    settingsTab.classList.toggle('bg-slate-800', !isSettings);
    settingsTab.classList.toggle('text-slate-200', !isSettings);
    progressPanel.classList.toggle('hidden', isSettings);
    settingsPanel.classList.toggle('hidden', !isSettings);
    if (isSettings) settingsPanel.scrollTop = 0;
    return true;
  }

  showProgressResetConfirmation() {
    const form = document.getElementById('progress-reset-confirmation');
    if (!form || !ProfileManager.isAuthenticated()) return false;
    form.classList.remove('hidden');
    form.reset();
    document.getElementById('progress-reset-status').textContent = '';
    document.getElementById('progress-reset-phrase')?.focus();
    return true;
  }

  cancelProgressReset() {
    const form = document.getElementById('progress-reset-confirmation');
    if (!form) return false;
    form.reset();
    form.classList.add('hidden');
    document.querySelector('[data-action="progress-reset-open"]')?.focus();
    return true;
  }

  async resetLearningProgress(event) {
    event.preventDefault();
    const form = event.target;
    const status = document.getElementById('progress-reset-status');
    const phrase = form.elements.confirmation.value;
    const pin = form.elements.pin.value;
    const password = form.elements.password.value;
    if (phrase !== 'RESET PROGRESS') {
      status.textContent = 'Type RESET PROGRESS exactly to confirm.';
      return false;
    }
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    status.textContent = 'Resetting this learner’s progress…';
    try {
      await ProfileManager.verifyParent(pin ? { pin } : { password });
      await ProfileManager.resetLearningProgress();
      this.renderParentDashboardContent(false);
      status.textContent = 'Learning progress was reset. Your account and settings are still active.';
      form.reset();
      form.classList.add('hidden');
      this.selectParentDashboardTab('settings');
    } catch (error) {
      form.elements.pin.value = '';
      form.elements.password.value = '';
      status.textContent = error.message || 'Progress could not be reset. Try again.';
    } finally {
      if (submit) submit.disabled = false;
    }
    return true;
  }

  renderAvatarOptions() {
    const options = document.getElementById('account-avatar-options');
    const profile = ProfileManager.getActiveProfile();
    const activeAvatar = profile?.avatar || ProfileManager.getAvatar('raven');
    const cosmeticFrame = window.CosmeticShop?.get(profile?.equippedCosmetic)?.frameClass || '';
    if (options) options.innerHTML = ProfileManager.AVATARS.map(avatar => `
      <label class="flex flex-col items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-center text-[11px] text-zinc-300 cursor-pointer hover:border-cyan-500 has-[:checked]:border-cyan-400 has-[:checked]:bg-cyan-950/50">
        <input class="sr-only" type="radio" name="account_avatar" value="${avatar.id}" aria-label="${avatar.name}" ${avatar.id === activeAvatar.id ? 'checked' : ''}>
        <span aria-hidden="true" class="w-9 h-9 rounded-full flex items-center justify-center text-xl ${avatar.image ? '' : avatar.color}">${renderAvatarArtwork(avatar)}</span>
      </label>
    `).join('');
    this.updateAvatarSaveButton();
    const currentAvatarIcon = document.getElementById('account-avatar-current-icon');
    const pickerCurrentAvatarIcon = document.getElementById('account-avatar-picker-current-icon');
    const currentAvatarName = document.getElementById('account-avatar-current-name');
    if (currentAvatarIcon) {
      currentAvatarIcon.innerHTML = renderAvatarArtwork(activeAvatar);
      currentAvatarIcon.className = `account-avatar-current__icon ${activeAvatar.image ? '' : activeAvatar.color} ${cosmeticFrame}`;
    }
    if (pickerCurrentAvatarIcon) {
      pickerCurrentAvatarIcon.innerHTML = renderAvatarArtwork(activeAvatar);
      pickerCurrentAvatarIcon.className = cosmeticFrame;
    }
    if (currentAvatarName) currentAvatarName.textContent = activeAvatar.name;
  }

  renderCosmeticShop(profile = ProfileManager.getActiveProfile(), statusMessage = '') {
    const items = document.getElementById('cosmetic-shop-items');
    const balance = document.getElementById('cosmetic-star-balance');
    const sessionNote = document.getElementById('cosmetic-shop-session-note');
    const status = document.getElementById('cosmetic-shop-status');
    if (!items || !window.CosmeticShop) return;

    const owned = new Set(profile?.ownedCosmetics || []);
    const equipped = profile?.equippedCosmetic || null;
    const avatar = profile?.avatar || ProfileManager.getAvatar('raven');
    if (balance) balance.textContent = String(profile?.stars || 0);
    if (sessionNote) sessionNote.textContent = ProfileManager.isAuthenticated()
      ? 'Purchased frames sync with this learner account.'
      : 'Guest purchases remain available only for this visit.';
    items.innerHTML = window.CosmeticShop.catalog.map(item => {
      const isOwned = owned.has(item.id);
      const isEquipped = equipped === item.id;
      const action = !item.available
        ? '<button type="button" disabled class="mt-3 w-full rounded-lg bg-zinc-800 px-3 py-2 text-sm font-bold text-zinc-500">Unavailable</button>'
        : isOwned
          ? isEquipped
            ? `<button type="button" data-action="cosmetic-unequip" class="mt-3 w-full rounded-lg bg-zinc-700 px-3 py-2 text-sm font-bold text-white">Remove frame</button>`
            : `<button type="button" data-action="cosmetic-equip" data-cosmetic-id="${escapeHtml(item.id)}" class="mt-3 w-full rounded-lg bg-cyan-700 px-3 py-2 text-sm font-bold text-white hover:bg-cyan-600">Equip frame</button>`
          : `<button type="button" data-action="cosmetic-purchase" data-cosmetic-id="${escapeHtml(item.id)}" class="mt-3 w-full rounded-lg bg-amber-400 px-3 py-2 text-sm font-bold text-zinc-950 hover:bg-amber-300">Buy ${escapeHtml(item.name)} for ${item.price} stars</button>`;
      return `
        <article role="listitem" data-cosmetic-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.name)}"
          class="rounded-lg border border-zinc-700 bg-zinc-900 p-3">
          <div class="flex items-center gap-3">
            <span aria-hidden="true" class="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 ${escapeHtml(item.frameClass)}">${renderAvatarArtwork(avatar)}</span>
            <span class="text-xl" aria-hidden="true">${escapeHtml(item.previewIcon)}</span>
          </div>
          <h5 class="mt-3 text-sm font-bold text-white">${escapeHtml(item.name)}</h5>
          <p class="mt-1 text-xs text-zinc-300">${escapeHtml(item.description)}</p>
          <p class="mt-2 text-[11px] text-zinc-400">Eligibility: ${escapeHtml(item.eligibility)}</p>
          <p class="mt-1 text-xs text-yellow-300">${item.price} stars</p>
          ${isEquipped ? '<p class="mt-1 text-xs font-bold text-emerald-300">Equipped</p>' : ''}
          ${action}
        </article>
      `;
    }).join('');
    if (status) status.textContent = statusMessage;
  }

  async purchaseCosmetic(cosmeticId) {
    const cosmetic = window.CosmeticShop?.get(cosmeticId);
    if (!cosmetic) {
      this.renderCosmeticShop(ProfileManager.getActiveProfile(), 'This cosmetic is not available.');
      return;
    }
    try {
      const result = await ProfileManager.purchaseCosmetic(cosmeticId);
      const messages = {
        unavailable: 'This cosmetic is not available.',
        'already-owned': `You already own the ${cosmetic.name}.`,
        'insufficient-stars': `You need ${cosmetic.price} stars to buy the ${cosmetic.name}.`,
        'account-changed': 'The active account changed before the purchase completed.'
      };
      const message = result.success
        ? `${cosmetic.name} purchased. You can equip it now.`
        : messages[result.reason] || 'Unable to purchase this cosmetic.';
      this.renderCosmeticShop(ProfileManager.getActiveProfile(), message);
      this.updateHeader();
    } catch (error) {
      const profile = ProfileManager.getActiveProfile();
      this.renderCosmeticShop(profile, error.message || 'Unable to purchase this cosmetic.');
    }
  }

  async equipCosmetic(cosmeticId) {
    const cosmetic = cosmeticId === null ? null : window.CosmeticShop?.get(cosmeticId);
    try {
      const result = await ProfileManager.equipCosmetic(cosmeticId);
      const message = result.success
        ? cosmetic ? `${cosmetic.name} equipped.` : 'Avatar frame removed.'
        : result.reason === 'not-owned'
          ? 'You must own this frame before equipping it.'
          : result.reason === 'already-equipped'
            ? 'This frame is already equipped.'
            : ProfileManager.lastSaveError || 'Unable to equip this frame.';
      this.renderCosmeticShop(ProfileManager.getActiveProfile(), message);
      this.updateHeader();
    } catch (error) {
      this.renderCosmeticShop(ProfileManager.getActiveProfile(), error.message || 'Unable to equip this frame.');
    }
  }

  updateAvatarSaveButton() {
    const selectedAvatar = document.querySelector('input[name="account_avatar"]:checked');
    const activeAvatar = ProfileManager.getActiveProfile()?.avatar || ProfileManager.getAvatar('raven');
    const saveButton = document.querySelector('#account-avatar-form [type="submit"]');
    if (saveButton) saveButton.disabled = !selectedAvatar || selectedAvatar.value === activeAvatar.id;
  }

  showAvatarPicker() {
    const settingsView = document.getElementById('account-settings-view');
    const avatarPicker = document.getElementById('account-avatar-picker');
    const cosmeticShop = document.getElementById('cosmetic-shop');
    const title = document.getElementById('account-modal-title');
    const description = document.getElementById('account-modal-description');
    if (!settingsView || !avatarPicker) return;
    this.renderAvatarOptions();
    settingsView.classList.add('hidden');
    avatarPicker.classList.remove('hidden');
    cosmeticShop?.classList.add('hidden');
    if (title) title.textContent = 'Choose an avatar';
    if (description) description.textContent = 'Select the avatar shown on your profile.';
    document.querySelector('#account-avatar-options input:checked')?.focus();
  }

  showAccountSettings() {
    const settingsView = document.getElementById('account-settings-view');
    const avatarPicker = document.getElementById('account-avatar-picker');
    const cosmeticShop = document.getElementById('cosmetic-shop');
    const title = document.getElementById('account-modal-title');
    const description = document.getElementById('account-modal-description');
    if (!settingsView || !avatarPicker) return;
    this.renderAvatarOptions();
    avatarPicker.classList.add('hidden');
    document.getElementById('account-family-view')?.classList.add('hidden');
    this.familySettingsRequest = (this.familySettingsRequest || 0) + 1;
    settingsView.classList.remove('hidden');
    cosmeticShop?.classList.remove('hidden');
    if (title) title.textContent = 'Account';
    if (description) description.textContent = 'Manage your family, password, and account settings.';
    document.getElementById('account-avatar-open')?.focus();
  }

  setAccountMode(mode) {
    this.accountMode = mode === 'register' ? 'register' : 'login';
    const register = this.accountMode === 'register';
    const loginTab = document.getElementById('account-login-tab');
    const registerTab = document.getElementById('account-register-tab');
    const confirmField = document.getElementById('account-confirm-field');
    const passwordInput = document.getElementById('account-password');
    const passwordLabel = document.getElementById('account-password-label');
    const submitButton = document.getElementById('account-submit-button');
    const message = document.getElementById('account-message');
    if (loginTab) {
      loginTab.setAttribute('aria-pressed', String(!register));
      loginTab.className = `px-3 py-2 rounded-md text-sm font-semibold ${register ? 'text-zinc-400 hover:text-white' : 'bg-zinc-700 text-white'}`;
    }
    if (registerTab) {
      registerTab.setAttribute('aria-pressed', String(register));
      registerTab.className = `px-3 py-2 rounded-md text-sm font-semibold ${register ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'}`;
    }
    if (confirmField) confirmField.classList.toggle('hidden', !register);
    if (passwordInput) passwordInput.autocomplete = register ? 'new-password' : 'current-password';
    if (passwordLabel) passwordLabel.textContent = register ? 'Password (12 characters minimum)' : 'Password';
    if (submitButton) submitButton.textContent = register ? 'Create account' : 'Sign in';
    if (message) message.classList.add('hidden');
  }

  setAccountMessage(text, isError = true) {
    const message = document.getElementById('account-message');
    if (!message) return;
    message.textContent = text;
    message.className = `mb-4 p-3 rounded-lg text-sm ${isError ? 'bg-rose-950/70 text-rose-200 border border-rose-800' : 'bg-emerald-950/70 text-emerald-200 border border-emerald-800'}`;
  }

  async submitAccountForm(event) {
    event.preventDefault();
    const username = document.getElementById('account-username')?.value.trim() || '';
    const password = document.getElementById('account-password')?.value || '';
    const confirmPassword = document.getElementById('account-confirm-password')?.value || '';
    const submitButton = document.getElementById('account-submit-button');
    if (this.accountMode === 'register' && password !== confirmPassword) {
      this.setAccountMessage('Passwords do not match.');
      return;
    }

    if (submitButton) submitButton.disabled = true;
    try {
      if (this.accountMode === 'register') await ProfileManager.registerAccount(username, password);
      else await ProfileManager.login(username, password);
      this.closeProfileModal();
      this.updateHeader();
      this.refreshCurrentView();
      if (this.pendingFamilyInvite) this.openProfileModal();
    } catch (error) {
      this.setAccountMessage(error.message || 'Unable to access this account.');
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }

  async changePasswordSubmit(event) {
    event.preventDefault();
    const currentPassword = document.getElementById('account-current-password')?.value || '';
    const newPassword = document.getElementById('account-new-password')?.value || '';
    const confirmPassword = document.getElementById('account-new-password-confirm')?.value || '';
    if (newPassword !== confirmPassword) {
      this.setAccountMessage('New passwords do not match.');
      return;
    }
    try {
      await ProfileManager.changePassword(currentPassword, newPassword);
      document.getElementById('account-password-form')?.reset();
      this.setAccountMessage('Password updated.', false);
    } catch (error) {
      this.setAccountMessage(error.message || 'Unable to update password.');
    }
  }

  async changeAvatarSubmit(event) {
    event.preventDefault();
    const selectedAvatar = document.querySelector('input[name="account_avatar"]:checked');
    if (!selectedAvatar) return;
    const profile = ProfileManager.getActiveProfile();
    if (selectedAvatar.value === profile.avatar.id) return;
    const saved = await ProfileManager.updateProfile({ ...profile, avatar: selectedAvatar.value });
    if (saved) {
      this.setAccountMessage('Avatar updated.', false);
      this.showAccountSettings();
    }
    else this.setAccountMessage(ProfileManager.lastSaveError || 'Unable to save your avatar.');
  }

  async logoutAccount() {
    try {
      await ProfileManager.logout();
    } catch (error) {
      this.setAccountMessage(error.message || 'Unable to sign out.');
    }
    this.closeProfileModal();
    this.updateHeader();
    this.refreshCurrentView();
  }

  async deleteAccount(event) {
    event?.preventDefault();
    const form = document.getElementById('delete-account-confirmation');
    if (!form) return;
    if (!form.reportValidity()) return;
    const password = document.getElementById('delete-account-password')?.value || '';
    try {
      await ProfileManager.deleteAccount(password);
      this.closeProfileModal();
      this.updateHeader();
      this.refreshCurrentView();
    } catch (error) {
      this.setAccountMessage(error.message || 'Unable to delete account.');
    }
  }

  showDeleteAccountConfirmation() {
    document.getElementById('delete-account-toggle')?.classList.add('hidden');
    document.getElementById('delete-account-confirmation')?.classList.remove('hidden');
    document.getElementById('delete-account-password')?.focus();
  }

  cancelDeleteAccount() {
    document.getElementById('delete-account-confirmation')?.classList.add('hidden');
    document.getElementById('delete-account-toggle')?.classList.remove('hidden');
    document.getElementById('delete-account-confirmation')?.reset();
  }

  closeProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (modal) this.closeDialog(modal);
    this.familySettingsRequest = (this.familySettingsRequest || 0) + 1;
    if (this.familyMembershipChanged) { this.familyMembershipChanged = false; if (this.currentView === 'recipes') this.refreshCurrentView(); }
  }

  selectProfile(profileId) {
    ProfileManager.setActiveProfile(profileId);
    this.closeProfileModal();
    this.updateHeader();
    this.refreshCurrentView();
  }

  confirmDeleteProfile(profileId, profileName) {
    if (confirm(`Are you sure you want to delete ${profileName}'s profile and progress across devices?`)) {
      ProfileManager.deleteProfile(profileId);
      this.openProfileModal();
      this.updateHeader();
      this.refreshCurrentView();
    }
  }

  createNewProfileSubmit(event) {
    event.preventDefault();
    const nameInput = document.getElementById('new-profile-name');
    const selectedAvatar = document.querySelector('input[name="new_avatar"]:checked');
    const name = nameInput ? nameInput.value.trim() : '';
    const avatarId = selectedAvatar ? selectedAvatar.value : 'raven';

    if (name) {
      ProfileManager.createProfile(name, avatarId);
      if (nameInput) nameInput.value = '';
      this.closeProfileModal();
      this.updateHeader();
      this.refreshCurrentView();
    }
  }

  // =========================================================================
  // PARENT / TEACHER PROGRESS REPORT
  // =========================================================================
  renderParentAnalytics(rangeDays = 30) {
    const profile = ProfileManager.getActiveProfile();
    const analytics = window.ProgressAnalytics.aggregateActivityHistory(
      profile?.activityHistory,
      rangeDays,
      new Date(),
      BELTS_DATA
    );
    const createCell = (value, className = 'py-2.5 px-3 text-slate-300') => {
      const cell = document.createElement('td');
      cell.className = className;
      cell.textContent = String(value);
      return cell;
    };
    const addEmptyRow = (tbody, message, columnCount) => {
      if (!tbody) return;
      const row = document.createElement('tr');
      const cell = createCell(message, 'py-4 px-3 text-center text-slate-400');
      cell.colSpan = columnCount;
      row.append(cell);
      tbody.replaceChildren(row);
    };

    const rangeSelect = document.getElementById('parent-analytics-range');
    if (rangeSelect) rangeSelect.value = String(rangeDays);

    const subjectsBody = document.getElementById('parent-analytics-subjects');
    if (analytics.subjects.length === 0) {
      addEmptyRow(subjectsBody, 'No completed activity history in this date range.', 4);
    } else if (subjectsBody) {
      subjectsBody.replaceChildren();
      analytics.subjects.forEach(subject => {
        const row = document.createElement('tr');
        row.className = 'border-b border-slate-800 text-xs sm:text-sm';
        const accuracy = subject.accuracy === null
          ? 'Not recorded'
          : `${subject.correctAnswers} / ${subject.totalAnswers} (${subject.accuracy}%)`;
        [
          subject.subject,
          subject.attempts,
          subject.totalAnswers,
          accuracy
        ].forEach((value, index) => {
          row.append(createCell(value, index === 0
            ? 'py-2.5 px-3 text-slate-300 font-medium'
            : 'py-2.5 px-3 text-center text-slate-400'));
        });
        subjectsBody.append(row);
      });
    }

    const trendsBody = document.getElementById('parent-analytics-trends');
    if (analytics.sampleCount === 0) {
      addEmptyRow(trendsBody, 'No daily trend data is available for this date range.', 3);
    } else if (trendsBody) {
      trendsBody.replaceChildren();
      analytics.days.forEach(day => {
        const row = document.createElement('tr');
        row.className = 'border-b border-slate-800 text-xs sm:text-sm';
        const dateLabel = new Intl.DateTimeFormat('en-AU', {
          dateStyle: 'medium',
          timeZone: 'UTC'
        }).format(new Date(`${day.date}T00:00:00Z`));
        const accuracy = day.accuracy === null
          ? 'Not recorded'
          : `${day.correctAnswers} / ${day.totalAnswers} (${day.accuracy}%)`;
        [dateLabel, day.attempts, accuracy].forEach((value, index) => {
          row.append(createCell(value, index === 0
            ? 'py-2.5 px-3 text-slate-300 font-medium'
            : 'py-2.5 px-3 text-center text-slate-400'));
        });
        trendsBody.append(row);
      });
    }

    const mappingsBody = document.getElementById('parent-analytics-mappings');
    if (analytics.activities.length === 0) {
      addEmptyRow(mappingsBody, 'No activity-to-skill mappings are available for this date range.', 4);
    } else if (mappingsBody) {
      mappingsBody.replaceChildren();
      analytics.activities.forEach(activity => {
        const row = document.createElement('tr');
        row.className = 'border-b border-slate-800 text-xs sm:text-sm';
        const skill = activity.skillName
          ? `${activity.beltName} - ${activity.skillName}`
          : activity.skillId
            ? `Unresolved Learning Centre skill (${activity.skillId})`
            : 'No Learning Centre skill mapping recorded';
        [activity.subject, activity.title, skill].forEach(value => row.append(createCell(value)));
        const curriculumCell = document.createElement('td');
        curriculumCell.className = 'py-2.5 px-3 text-slate-300';
        if (activity.australianCurriculum) {
          const mapping = activity.australianCurriculum;
          const link = document.createElement('a');
          link.href = mapping.sourceUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = `${mapping.code} (${mapping.yearLevel})`;
          link.setAttribute('aria-label', `${mapping.code}, ${mapping.title}; ${mapping.curriculumVersion}, official source opens in a new tab`);
          link.className = 'text-sky-300 underline underline-offset-2 hover:text-sky-200';
          curriculumCell.append(link);
          const note = document.createElement('span');
          note.className = 'mt-1 block text-xs text-slate-400';
          note.textContent = `${mapping.title}. ${mapping.scopeNote} ${mapping.curriculumVersion}.`;
          curriculumCell.append(note);
        } else {
          curriculumCell.textContent = 'Not mapped';
        }
        row.append(curriculumCell);
        mappingsBody.append(row);
      });
    }
  }

  showParentOverview() {
    const modal = document.getElementById('parent-modal');
    const gate = document.getElementById('parent-access-gate');
    const content = document.getElementById('parent-dashboard-content');
    if (!modal || !gate || !content) return false;

    const profileModal = document.getElementById('profile-modal');
    const accountModalIsOpen = profileModal && !profileModal.classList.contains('hidden');
    const focusReturn = document.querySelector('[data-action="account-open"]');
    if (accountModalIsOpen) this.closeDialog(profileModal);

    if (ProfileManager.isAuthenticated()) {
      gate.classList.remove('hidden');
      content.classList.add('hidden');
      const accessForm = gate.querySelector('form');
      accessForm?.reset();
      const hasPin = ProfileManager.account?.parentPinEnabled === true;
      document.getElementById('parent-pin-description').textContent = hasPin
        ? 'A parent PIN is enabled. Enter your account password to change or disable it.'
        : 'Add a 4–6 digit PIN for quick parent dashboard access. Your account password is required to change it.';
      document.getElementById('parent-access-pin').classList.toggle('hidden', !hasPin);
      document.getElementById('parent-access-pin').required = false;
      document.getElementById('parent-access-pin-label').classList.toggle('hidden', !hasPin);
      document.getElementById('parent-pin-disable')?.classList.toggle('hidden', !hasPin);
      document.getElementById('parent-access-password').required = !hasPin;
      document.getElementById('progress-reset-pin')?.classList.toggle('hidden', !hasPin);
      document.getElementById('progress-reset-pin').required = false;
      document.getElementById('progress-reset-password').classList.remove('hidden');
      document.getElementById('progress-reset-password').required = !hasPin;
      document.getElementById('parent-access-status').textContent = '';
      this.openDialog(modal);
      if (accountModalIsOpen) this.dialogFocusReturn.set(modal, focusReturn);
      document.getElementById(hasPin ? 'parent-access-pin' : 'parent-access-password')?.focus();
      return true;
    }

    this.renderParentDashboardContent(true);
    this.openDialog(modal);
    if (accountModalIsOpen) this.dialogFocusReturn.set(modal, focusReturn);
    return true;
  }

  async submitParentAccess(event) {
    event.preventDefault();
    const status = document.getElementById('parent-access-status');
    const passwordInput = document.getElementById('parent-access-password');
    const account = ProfileManager.account;
    const pinInput = document.getElementById('parent-access-pin');
    if (!account || (!passwordInput?.value && !pinInput?.value)) return false;
    status.textContent = 'Verifying parent access…';
    try {
      await ProfileManager.verifyParent(pinInput?.value ? { pin: pinInput.value } : { password: passwordInput.value });
      passwordInput.value = '';
      if (pinInput) pinInput.value = '';
      document.getElementById('parent-access-gate')?.classList.add('hidden');
      this.renderParentDashboardContent(false);
      status.textContent = '';
      document.getElementById('parent-tab-progress')?.focus();
      return true;
    } catch (error) {
      passwordInput.value = '';
      if (pinInput) pinInput.value = '';
      status.textContent = error.status === 429
        ? 'Too many attempts. Wait before trying again.'
        : error.status === 503
          ? 'Parent access is temporarily unavailable. Try again later.'
          : 'We couldn’t confirm parent access. Check your PIN or password and try again.';
      (account.parentPinEnabled ? pinInput : passwordInput)?.focus();
      return false;
    }
  }

  async submitParentPin(event) {
    event.preventDefault();
    const form = event.target;
    const status = document.getElementById('parent-pin-status');
    const password = form.elements.password.value;
    const pin = form.elements.pin.value;
    if (!password || !/^\d{4,6}$/.test(pin)) {
      status.textContent = 'Enter your account password and a 4–6 digit PIN.';
      return false;
    }
    try {
      await ProfileManager.updateParentPin(password, pin);
      form.reset();
      document.getElementById('parent-pin-disable')?.classList.remove('hidden');
      document.getElementById('parent-pin-description').textContent = 'A parent PIN is enabled. Enter your account password to change or disable it.';
      status.textContent = 'Parent PIN saved.';
    } catch (error) {
      form.elements.password.value = '';
      status.textContent = error.message || 'Parent PIN could not be saved.';
    }
    return false;
  }

  async submitParentPinDisable() {
    const form = document.getElementById('parent-pin-form');
    const status = document.getElementById('parent-pin-status');
    const password = form?.elements.password.value;
    if (!password) {
      status.textContent = 'Enter your account password first, then choose Disable PIN.';
      form?.elements.password.focus();
      return false;
    }
    try {
      await ProfileManager.updateParentPin(password, null);
      form.reset();
      document.getElementById('parent-pin-disable')?.classList.add('hidden');
      document.getElementById('parent-pin-description').textContent = 'Add a 4–6 digit PIN for quick parent dashboard access. Your account password is required to change it.';
      status.textContent = 'Parent PIN disabled.';
    } catch (error) {
      form.elements.password.value = '';
      status.textContent = error.message || 'Parent PIN could not be disabled.';
    }
    return false;
  }

  renderParentDashboardContent(isGuest = false) {
    const content = document.getElementById('parent-dashboard-content');
    if (!content) return false;
    content.classList.remove('hidden');
    const notice = document.getElementById('parent-session-notice');
    if (notice) {
      notice.classList.toggle('hidden', !isGuest);
      notice.textContent = isGuest
        ? 'Guest view: this dashboard is not protected by parent sign-in. Changes to guest preferences last only for this visit.'
        : '';
    }
    const profile = ProfileManager.getActiveProfile();
    const progress = profile?.skillsProgress || {};

    let tableRows = '';
    BELTS_DATA.forEach(belt => {
      belt.skills.forEach(skill => {
        const stat = progress[skill.id] || { correct: 0, total: 0, bestScore: 0, timesTrained: 0, stars: 0 };
        const is10 = (stat.bestScore || 0) >= 10;
        tableRows += `
          <tr class="border-b border-slate-800 text-xs sm:text-sm">
            <td class="py-2.5 px-3 font-ninja text-white">${belt.name.replace(' Belt', '')}</td>
            <td class="py-2.5 px-3 text-slate-300 font-medium">${skill.name}</td>
            <td class="py-2.5 px-3 text-center text-slate-400">${stat.timesTrained || 0}</td>
            <td class="py-2.5 px-3 text-center font-bold ${is10 ? 'text-yellow-400' : 'text-slate-300'}">${stat.bestScore || 0} / 10</td>
            <td class="py-2.5 px-3 text-center font-bold ${is10 ? 'text-yellow-400' : 'text-slate-500'}">${is10 ? '🌟 10/10 MASTER' : (stat.timesTrained > 0 ? 'Trained' : 'Untrained')}</td>
          </tr>
        `;
      });
    });

    const tbody = document.getElementById('parent-stats-tbody');
    if (tbody) tbody.innerHTML = tableRows;

    const activityTbody = document.getElementById('parent-activity-stats-tbody');
    if (activityTbody) {
      const activities = Object.entries(ProfileManager.normalizeActivityProgress(profile?.activityProgress))
        .sort(([, first], [, second]) =>
          first.subject.localeCompare(second.subject) || first.title.localeCompare(second.title)
        );
      if (activities.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 6;
        cell.className = 'py-4 px-3 text-center text-slate-400';
        cell.textContent = 'No completed Learning Centre activities yet.';
        row.append(cell);
        activityTbody.replaceChildren(row);
      } else {
        activityTbody.replaceChildren();
        activities.forEach(([, stat]) => {
          const row = document.createElement('tr');
          row.className = 'border-b border-slate-800 text-xs sm:text-sm';
          const scoreLabel = stat.kind === 'quiz' && stat.bestTotal
            ? `${stat.bestScore} / ${stat.bestTotal} ${stat.scoreUnit}`
            : `${stat.bestScore} ${stat.scoreUnit}`;
          const accuracy = stat.kind !== 'quiz'
            ? 'Not measured'
            : stat.totalAnswers > 0
              ? `${stat.correctAnswers} / ${stat.totalAnswers} (${Math.round(stat.correctAnswers / stat.totalAnswers * 100)}%)`
              : 'Not recorded';
          const mastered = stat.kind === 'quiz' && stat.bestTotal > 0 && stat.bestScore >= stat.bestTotal;
          const status = stat.timesPlayed === 0 ? 'Not started' : mastered ? 'Mastered' : 'Completed';
          const values = [
            stat.subject,
            stat.title,
            `${stat.timesPlayed} ${stat.timesPlayed === 1 ? 'play' : 'plays'}`,
            scoreLabel,
            accuracy,
            status
          ];
          values.forEach((value, index) => {
            const cell = document.createElement('td');
            cell.className = index < 2
              ? 'py-2.5 px-3 text-slate-300 font-medium'
              : 'py-2.5 px-3 text-center text-slate-400';
            cell.textContent = String(value);
            row.append(cell);
          });
          activityTbody.append(row);
        });
      }
    }

    const studentNameEl = document.getElementById('parent-student-name');
    if (studentNameEl) studentNameEl.textContent = profile ? profile.name : 'Learner';

    this.spellingListEditingId = null;
    this.setSpellingListStatus('');
    this.renderParentSpellingLists();
    this.renderParentAnalytics(this.parentAnalyticsRangeDays || 30);
    this.renderLearningPreferences(profile);
    const themeSelect = document.getElementById('account-theme');
    if (themeSelect) themeSelect.value = profile.theme;
    const soundToggle = document.getElementById('parent-sound-enabled');
    if (soundToggle) soundToggle.checked = profile.soundEnabled;
    const timingControl = document.getElementById('parent-practice-timing');
    if (timingControl) timingControl.value = profile.practiceTiming;
    const speechRate = Math.round(profile.speechRate * 100);
    const speechRateSlider = document.getElementById('parent-speech-rate');
    if (speechRateSlider) speechRateSlider.value = String(speechRate);
    const speechRateOutput = document.getElementById('parent-speech-rate-value');
    if (speechRateOutput) speechRateOutput.textContent = `${speechRate}% speed`;
    const dyslexiaFriendlyToggle = document.getElementById('parent-dyslexia-friendly');
    if (dyslexiaFriendlyToggle) dyslexiaFriendlyToggle.checked = profile.dyslexiaFriendly === true;
    const settingsStatus = document.getElementById('parent-settings-status');
    if (settingsStatus) settingsStatus.textContent = '';
    document.getElementById('progress-reset-confirmation')?.classList.add('hidden');
    document.getElementById('parent-reset-section')?.classList.toggle('hidden', isGuest);
    this.selectParentDashboardTab('progress');
    return true;
  }

  closeParentModal() {
    const modal = document.getElementById('parent-modal');
    if (modal) this.closeDialog(modal);
  }
}

window.app = new App();
window.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});
