Object.assign(App.prototype, {
  showLearningCentre() {
    this.currentView = 'learning-centre';
    if (window.location.pathname.replace(/\/+$/, '') === '/learning') {
      this.navigateToPath('/learning-centre', true);
    }
    this.rememberModule('learning-centre');
    const main = document.getElementById('app-main');
    if (!main) return;
    main.dataset.page = 'learning-centre';

    const profile = ProfileManager.getActiveProfile();
    this.updateHeader();

    main.innerHTML = `
      <div class="max-w-6xl mx-auto px-4 py-6 sm:py-8">

        <!-- Breadcrumb: Back to Raven & Llama Top Level Page -->
        <button data-action="home" class="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 mb-6 transition font-bold group">
          <span class="group-hover:-translate-x-1 transition-transform">←</span>
          <span>Back to ${window.brandWordmark()} Home</span>
        </button>

        <section class="learning-intro">
          <div class="learning-intro__copy">
            <div class="module-eyebrow">
              <span>Academy for curious minds</span>
            </div>
            <h1 class="learning-intro__title font-ninja font-bold">
              ${window.brandWordmark()} <span class="learning-title-accent">Learning Centre</span>
            </h1>
            <p class="learning-intro__description">
              Train your maths skills, master times tables, explore spelling, or set off on a science discovery mission!
            </p>
          </div>

          <div class="learning-intro__actions">
            <button data-action="learning-quests" class="btn-ninja px-5 py-3 rounded-2xl bg-cyan-900/60 hover:bg-cyan-800 border-2 border-cyan-600 text-cyan-200 font-ninja font-bold flex items-center gap-2 shadow-lg text-sm">
              🧭 Learning Quests
            </button>
            <button data-action="trophy-room" class="btn-ninja px-5 py-3 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border-2 border-amber-400 text-amber-300 font-ninja font-bold flex items-center gap-2 shadow-lg text-sm">
              🏆 Trophy Room
            </button>
            <button data-action="parent-report" class="btn-ninja px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border-2 border-slate-600 text-slate-200 font-medium flex items-center gap-2 shadow-lg text-xs sm:text-sm">
              📊 Progress
            </button>
          </div>
        </section>

        <section aria-labelledby="learning-subjects-title" class="mb-10">
          <h2 id="learning-subjects-title" class="font-ninja text-2xl text-white font-bold">Explore by subject</h2>
          <p class="mt-2 mb-5 text-sm text-slate-300">Explore a subject or choose a programme to get started.</p>
          <div id="learning-modules-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
        </section>
        <div class="mb-8">${this.renderLearningRecommendations(profile)}</div>
        <div class="mb-8">${this.renderDailyChallenges()}</div>
        <div class="mb-8">${ProfileManager.renderLeaderboard('learning', 'Learning Centre Leaderboard')}</div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          ${ProfileManager.renderLeaderboard('maths', 'Maths Masters Top Scores')}
          ${ProfileManager.renderLeaderboard('times_tables', 'Times Tables Top Scores')}
        </div>

      </div>
    `;

    const modulesGrid = main.querySelector('#learning-modules-grid');
    if (!modulesGrid) throw new Error('Learning Centre subject grid was not rendered');

    const subjects = [
      { id: 'maths-world', name: 'Maths World', icon: '🔢', description: 'Numbers, fractions, money and time.', links: [['maths-world', 'Explore Maths World'], ['dojo', 'Open Maths Masters Dojo'], ['times-tables', 'Open Times Tables Dojo']] },
      { id: 'spelling-words', name: 'Spelling & Words', icon: '📚', description: 'Spelling, phonics, rhyming and word games, including Word Builder.', links: [['spelling-home', 'Explore Spelling & Words']] },
      { id: 'science-lab', name: 'Science Lab', icon: '🔬', description: 'Explore space, plants, habitats and experiments.', links: [['science-lab', 'Explore Science Lab']] },
      { id: 'geography-world', name: 'Geography & The World', icon: '🌍', description: 'Maps, flags, countries and capitals.', links: [['geography-world', 'Explore Geography & The World']] },
      { id: 'history-discovery', name: 'History & Discovery', icon: '🏺', description: 'Travel through time and investigate artifacts.', links: [['history-hub', 'Explore History & Discovery']] },
      { id: 'brain-power', name: 'Brain Power', icon: '🧠', description: 'Patterns, memory and code-breaking puzzles.', links: [['brain-power-hub', 'Explore Brain Power']] },
      { id: 'life-skills', name: 'Life Skills', icon: '🌟', description: 'Practise everyday skills through play.', links: [['life-skills-party', 'Plan a Party'], ['telling-time', 'Explore Telling Time'], ['money-home', 'Money Masters']] }
    ];
    modulesGrid.replaceChildren(...subjects.map(subject => {
      const card = document.createElement('section');
      card.className = 'learning-subject-card';
      card.dataset.subject = subject.id;
      card.setAttribute('aria-labelledby', subject.id + '-title');
      const heading = document.createElement('div');
      heading.className = 'learning-subject-heading';
      const icon = document.createElement('span');
      icon.className = 'learning-subject-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = subject.icon;
      const copy = document.createElement('div');
      const title = document.createElement('h3');
      title.className = 'learning-subject-title';
      title.id = subject.id + '-title';
      title.textContent = subject.name;
      const description = document.createElement('p');
      description.className = 'learning-subject-description';
      description.textContent = subject.description;
      copy.append(title, description);
      heading.append(icon, copy);
      const links = document.createElement('div');
      links.className = 'learning-subject-programs';
      subject.links.forEach(([action, label]) => {
        const button = document.createElement(action === 'dojo' ? 'a' : 'button');
        if (action === 'dojo') button.href = '#maths-masters';
        else button.type = 'button';
        button.className = 'learning-program-link';
        button.dataset.action = action;
        button.textContent = label;
        links.append(button);
      });
      card.append(heading, links);
      return card;
    }));

    ProfileManager.loadLeaderboard('learning');
    ProfileManager.loadLeaderboard('maths');
    ProfileManager.loadLeaderboard('times_tables');
  },

  renderLearningRecommendations(profile, placement = 'learning-centre') {
    const idPrefix = placement === 'home' ? 'home' : 'learning';
    const sectionId = `${idPrefix}-recommendations`;
    const headingId = `${sectionId}-title`;
    const recommendations = window.LearningRecommendations?.recommend(profile, {
      isAvailable: activity => typeof this[activity.startMethod] === 'function'
    }) || [];
    const cards = recommendations.map(activity => `
      <li class="flex flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-4 sm:flex-row sm:items-center sm:justify-between" data-recommendation="${escapeHtml(activity.activityId)}">
        <div class="min-w-0">
          <p class="learning-recommendation-subject text-xs font-bold uppercase tracking-wide text-cyan-300">${escapeHtml(activity.subject)}</p>
          <h3 class="mt-1 font-ninja text-lg font-bold text-white">${escapeHtml(activity.title)}</h3>
          <p class="mt-1 text-sm text-slate-300">${escapeHtml(activity.reason)}</p>
        </div>
        <button type="button" data-action="recommendation-start" data-activity-id="${escapeHtml(activity.activityId)}" class="shrink-0 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
          Try ${escapeHtml(activity.title)}${activity.difficulty ? ` · ${escapeHtml(activity.difficulty)}` : ''}
        </button>
      </li>
    `).join('');
    return `
      <section id="${sectionId}" class="rounded-3xl border border-violet-700/60 bg-gradient-to-br from-violet-950/70 via-slate-900 to-cyan-950/70 p-5 shadow-xl sm:p-7" aria-labelledby="${headingId}">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-violet-300">Your next steps</p>
            <h2 id="${headingId}" class="mt-1 font-ninja text-2xl font-bold text-white">Recommended for you</h2>
          </div>
          <p class="text-sm text-slate-300">Based on this learner’s practice and year settings.</p>
        </div>
        ${cards
          ? `<ul class="mt-5 grid gap-3">${cards}</ul>`
          : '<p class="mt-4 rounded-2xl border border-slate-700 bg-slate-950/60 p-4 text-sm text-slate-300" role="status">Great work. There is no specific activity to recommend right now. Choose any subject to keep exploring.</p>'}
      </section>
    `;
  },

  startRecommendedActivity(activityId) {
    const profile = ProfileManager.getActiveProfile();
    const options = {
      isAvailable: activity => typeof this[activity.startMethod] === 'function'
    };
    const recommendation = window.LearningRecommendations?.recommend(profile, options)
      .find(activity => activity.activityId === activityId);
    const catalogEntry = window.LearningRecommendations?.getCatalog()
      .find(activity => activity.activityId === recommendation?.activityId);
    if (!recommendation || !catalogEntry || typeof this[catalogEntry.startMethod] !== 'function') return false;

    const args = [...catalogEntry.arguments];
    if (catalogEntry.difficultySubject) {
      args.push(ProfileManager.getSubjectDifficulty(catalogEntry.difficultySubject));
    } else if (catalogEntry.schoolYearDifficulty) {
      const year = ProfileManager.isValidSchoolYear(profile?.schoolYear) ? profile.schoolYear : 3;
      args.push(year <= 2 ? 'easy' : year <= 6 ? 'medium' : 'hard');
    }
    this[catalogEntry.startMethod](...args);
    return true;
  }
});
