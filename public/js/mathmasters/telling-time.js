const TIME_ACTIVITY_MODES = [
  {
    id: 'hours',
    title: "O'Clock & Half Past",
    description: 'Read an analogue clock showing an hour or half past.',
    minutes: [0, 30],
    display: 'analogue'
  },
  {
    id: 'quarters',
    title: 'Quarter Past & To',
    description: 'Match quarter past and quarter to on the clock.',
    minutes: [0, 15, 30, 45],
    display: 'analogue'
  },
  {
    id: 'five-minute',
    title: 'Five-Minute Clock Match',
    description: 'Read analogue clocks in five-minute steps.',
    minutes: Array.from({ length: 12 }, (_, index) => index * 5),
    display: 'analogue'
  },
  {
    id: 'digital',
    title: 'Digital to Analogue',
    description: 'Choose the analogue clock that matches the digital time.',
    minutes: Array.from({ length: 12 }, (_, index) => index * 5),
    display: 'digital'
  },
  {
    id: 'set-clock',
    title: 'Set the Clock',
    description: 'Drag the hands to show the time. The hour hand moves as the minutes pass.',
    minutes: Array.from({ length: 12 }, (_, index) => index * 5),
    display: 'interactive'
  }
];

class TimeTelling {
  static formatTime(hour, minute) {
    return `${hour}:${String(minute).padStart(2, '0')}`;
  }

  static formatClockSvg(time, size = 200, interactive = false) {
    const [hour, minute] = time.split(':').map(Number);
    const minuteAngle = minute * 6;
    const hourAngle = ((hour % 12) + minute / 60) * 30;
    const marks = Array.from({ length: 12 }, (_, index) => {
      const angle = (index * 30 - 90) * Math.PI / 180;
      const x1 = 100 + 78 * Math.cos(angle);
      const y1 = 100 + 78 * Math.sin(angle);
      const x2 = 100 + 86 * Math.cos(angle);
      const y2 = 100 + 86 * Math.sin(angle);
      const numberX = 100 + 64 * Math.cos(angle);
      const numberY = 104 + 64 * Math.sin(angle);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#64748b" stroke-width="2" /><text x="${numberX.toFixed(1)}" y="${numberY.toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#e2e8f0">${index || 12}</text>`;
    }).join('');

    const hands = interactive
      ? `
        <g id="time-clock-hour-hand" class="time-clock-hand" data-clock-hand="hour" role="slider" tabindex="0" aria-label="Hour hand" aria-valuemin="1" aria-valuemax="12" aria-valuenow="${hour}" aria-valuetext="${hour} o'clock; move with arrow keys">
          <line x1="100" y1="100" x2="100" y2="43" stroke="transparent" stroke-width="18" stroke-linecap="round" />
          <line x1="100" y1="100" x2="100" y2="43" stroke="#38bdf8" stroke-width="7" stroke-linecap="round" pointer-events="none" />
        </g>
        <g id="time-clock-minute-hand" class="time-clock-hand" data-clock-hand="minute" role="slider" tabindex="0" aria-label="Minute hand" aria-valuemin="0" aria-valuemax="55" aria-valuenow="${minute}" aria-valuetext="${minute} minutes; move with arrow keys">
          <line x1="100" y1="100" x2="100" y2="25" stroke="transparent" stroke-width="18" stroke-linecap="round" />
          <line x1="100" y1="100" x2="100" y2="25" stroke="#f8fafc" stroke-width="4" stroke-linecap="round" pointer-events="none" />
        </g>
      `
      : `
        <line x1="100" y1="100" x2="100" y2="43" stroke="#38bdf8" stroke-width="7" stroke-linecap="round" transform="rotate(${hourAngle} 100 100)" />
        <line x1="100" y1="100" x2="100" y2="25" stroke="#f8fafc" stroke-width="4" stroke-linecap="round" transform="rotate(${minuteAngle} 100 100)" />
      `;

    return `
      <svg class="${interactive ? 'time-clock time-clock--interactive' : 'time-clock'}" viewBox="0 0 200 200" width="${size}" height="${size}" role="${interactive ? 'group' : 'img'}" aria-label="${interactive ? 'Interactive clock. Drag either hand or focus a hand and use the arrow keys.' : `Analogue clock showing ${time}`}" ${interactive ? 'aria-describedby="time-clock-help"' : ''}>
        <circle cx="100" cy="100" r="94" fill="#0f172a" stroke="#fbbf24" stroke-width="4" />
        ${marks}
        ${hands}
        <circle cx="100" cy="100" r="5" fill="#fbbf24" />
      </svg>
    `;
  }

  static generateQuestion(modeId, random = Math.random) {
    const mode = TIME_ACTIVITY_MODES.find(item => item.id === modeId);
    if (!mode) return null;

    const hour = Math.floor(random() * 12) + 1;
    const minute = mode.minutes[Math.floor(random() * mode.minutes.length)];
    const answer = TimeTelling.formatTime(hour, minute);
    const distractors = [];
    for (let otherHour = 1; otherHour <= 12; otherHour++) {
      for (const otherMinute of mode.minutes) {
        const option = TimeTelling.formatTime(otherHour, otherMinute);
        if (option !== answer) distractors.push(option);
      }
    }

    for (let index = distractors.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(random() * (index + 1));
      [distractors[index], distractors[swapIndex]] = [distractors[swapIndex], distractors[index]];
    }

    const options = [answer, ...distractors.slice(0, 3)];
    for (let index = options.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(random() * (index + 1));
      [options[index], options[swapIndex]] = [options[swapIndex], options[index]];
    }

    return { answer, hour, minute, options, display: mode.display };
  }
}

Object.assign(App.prototype, {
  showTellingTime() {
    this.currentView = 'telling-time';
    this.rememberModule('telling-time');
    const main = document.getElementById('app-main');
    if (!main) return;
    main.dataset.page = 'telling-time';
    this.updateHeader();

    main.innerHTML = `
      <div class="max-w-5xl mx-auto px-4 py-6 sm:py-8">
        <div class="flex items-center justify-between mb-6">
          <button data-action="learning-centre" class="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 font-semibold">
            ← Back to Learning Centre
          </button>
          <button data-action="home" class="text-xs text-slate-400 hover:text-white">🏠 Home</button>
        </div>
        <div class="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 border-2 border-amber-500/60 rounded-3xl p-6 sm:p-8 mb-8 shadow-2xl">
          <div class="flex items-center gap-3 mb-2">
            <span class="text-4xl" aria-hidden="true">🕰️</span>
            <h1 class="font-ninja text-3xl sm:text-4xl text-amber-300 font-bold">Telling Time</h1>
          </div>
          <p class="text-slate-300 max-w-2xl">Practise reading analogue clock faces and matching them with digital times. Choose an activity to get started!</p>
        </div>
        <h2 id="time-activity-menu-title" tabindex="-1" class="font-ninja text-2xl text-white font-bold mb-4">Choose an activity</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${TIME_ACTIVITY_MODES.map((mode, index) => `
            <button type="button" data-action="time-mode" data-time-mode="${mode.id}"
                    class="text-left p-5 rounded-2xl bg-slate-900 border-2 border-slate-700 hover:border-amber-400 transition shadow-xl">
              <span class="text-2xl" aria-hidden="true">${['🕒', '🕓', '⏰', '⌚', '🕰️'][index]}</span>
              <h3 class="font-ninja text-xl text-amber-300 font-bold mt-2">${mode.title}</h3>
              <p class="text-sm text-slate-300 mt-1">${mode.description}</p>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    main.querySelector?.('#time-activity-menu-title')?.focus();
  },

  startTimeActivity(modeId) {
    const mode = TIME_ACTIVITY_MODES.find(item => item.id === modeId);
    if (!mode) return;
    this.timeActivity = {
      mode,
      questions: Array.from({ length: 10 }, () => ({
        ...TimeTelling.generateQuestion(mode.id),
        feedback: {
          correct: 'Correct! Great time telling!',
          incorrect: 'Not quite — try reading the clock another way.',
          explanation: 'The short hand shows the hour. The long hand shows the minutes, counted around the clock in fives.',
          audioHint: 'Read the short hand for the hour, then count the minutes from the long hand.',
          workedExample: {
            title: 'Read an analogue clock',
            steps: [
              { label: 'Find the hour', detail: 'Look at the short hand first.' },
              { label: 'Count the minutes', detail: 'Each number the long hand passes counts five minutes.' }
            ]
          }
        }
      })),
      index: 0,
      score: 0,
      selected: null,
      clockTime: { hour: 12, minute: 0 }
    };
    this.timeActivityEngine = new ActivityEngine();
    this.timeActivityEngine.startQuiz({
      id: `telling-time-${mode.id}`,
      title: mode.title,
      subject: 'Life Skills',
      questions: this.timeActivity.questions,
      settings: { trackProgress: true }
    });
    this.renderTimeActivity();
  },

  answerTimeActivity(answer) {
    const activity = this.timeActivity;
    const question = activity?.questions[activity.index];
    const validAnswer = question?.display === 'interactive'
      ? /^(?:[1-9]|1[0-2]):[0-5][05]$/.test(answer)
      : question?.options.includes(answer);
    if (!question || activity.selected !== null || !validAnswer) return;
    activity.selected = answer;
    this.timeActivityEngine.submitAnswer(answer);
    activity.score = this.timeActivityEngine.score;
    this.renderTimeActivity();
  },

  retryTimeActivityAnswer() {
    const activity = this.timeActivity;
    if (!activity || activity.selected === null || !this.timeActivityEngine.allowRetry()) return;
    activity.selected = null;
    this.renderTimeActivity();
  },

  setTimeActivityClock(hour, minute) {
    const activity = this.timeActivity;
    if (!activity || !Number.isInteger(hour) || hour < 1 || hour > 12 ||
      !Number.isInteger(minute) || minute < 0 || minute > 55 || minute % 5 !== 0) return false;
    activity.clockTime = { hour, minute };
    const hourHand = document.getElementById('time-clock-hour-hand');
    const minuteHand = document.getElementById('time-clock-minute-hand');
    const status = document.getElementById('time-clock-current');
    const hourAngle = ((hour % 12) + minute / 60) * 30;
    const minuteAngle = minute * 6;
    if (hourHand) {
      hourHand.setAttribute('transform', `rotate(${hourAngle} 100 100)`);
      hourHand.setAttribute('aria-valuenow', String(hour));
      hourHand.setAttribute('aria-valuetext', `${hour} o'clock, with the hour hand partway to ${hour === 12 ? 1 : hour + 1}`);
    }
    if (minuteHand) {
      minuteHand.setAttribute('transform', `rotate(${minuteAngle} 100 100)`);
      minuteHand.setAttribute('aria-valuenow', String(minute));
      minuteHand.setAttribute('aria-valuetext', `${minute} minutes`);
    }
    if (status) status.textContent = `Your clock shows ${TimeTelling.formatTime(hour, minute)}.`;
    return true;
  },

  setTimeActivityClockFromPointer(hand, event) {
    const svg = document.querySelector('.time-clock--interactive');
    const activity = this.timeActivity;
    if (!svg || !activity || !['hour', 'minute'].includes(hand)) return false;
    const inverse = svg.getScreenCTM()?.inverse();
    if (!inverse) return false;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    const angle = (Math.atan2(point.x - 100, 100 - point.y) * 180 / Math.PI + 360) % 360;
    let { hour, minute } = activity.clockTime;
    if (hand === 'minute') {
      const nextMinute = Math.round(angle / 30) % 12 * 5;
      if (minute >= 50 && nextMinute <= 5) hour = hour === 12 ? 1 : hour + 1;
      else if (minute <= 5 && nextMinute >= 50) hour = hour === 1 ? 12 : hour - 1;
      minute = nextMinute;
    } else {
      const nearestHour = Math.round((angle - minute * 0.5) / 30 + 12) % 12;
      hour = nearestHour || 12;
    }
    return this.setTimeActivityClock(hour, minute);
  },

  adjustTimeActivityClock(hand, direction) {
    const activity = this.timeActivity;
    if (!activity?.clockTime || !['hour', 'minute'].includes(hand) || ![-1, 1].includes(direction)) return false;
    let { hour, minute } = activity.clockTime;
    if (hand === 'minute') {
      minute += direction * 5;
      if (minute > 55) { minute = 0; hour = hour === 12 ? 1 : hour + 1; }
      if (minute < 0) { minute = 55; hour = hour === 1 ? 12 : hour - 1; }
    } else {
      hour = ((hour - 1 + direction + 12) % 12) + 1;
    }
    return this.setTimeActivityClock(hour, minute);
  },

  attachTimeActivityClock() {
    const svg = document.querySelector('.time-clock--interactive');
    if (!svg) return;
    svg.addEventListener('pointerdown', event => {
      const hand = event.target.closest?.('[data-clock-hand]');
      if (!hand || event.button !== 0 || event.isPrimary === false) return;
      this.timeClockDrag = { pointerId: event.pointerId, hand: hand.dataset.clockHand };
      if (svg.setPointerCapture && event.isTrusted) svg.setPointerCapture(event.pointerId);
      event.preventDefault();
      this.setTimeActivityClockFromPointer(this.timeClockDrag.hand, event);
    });
    svg.addEventListener('pointermove', event => {
      if (this.timeClockDrag?.pointerId !== event.pointerId) return;
      this.setTimeActivityClockFromPointer(this.timeClockDrag.hand, event);
      event.preventDefault();
    });
    const finishDrag = event => {
      if (this.timeClockDrag?.pointerId === event.pointerId) this.timeClockDrag = null;
    };
    svg.addEventListener('pointerup', finishDrag);
    svg.addEventListener('pointercancel', finishDrag);
    svg.addEventListener('keydown', event => {
      const hand = event.target.closest?.('[data-clock-hand]');
      if (!hand || !['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const direction = ['ArrowUp', 'ArrowRight'].includes(event.key) ? 1 : -1;
      this.adjustTimeActivityClock(hand.dataset.clockHand, direction);
    });
  },

  submitTimeActivityClock() {
    const time = this.timeActivity?.clockTime;
    if (!time) return;
    this.answerTimeActivity(TimeTelling.formatTime(time.hour, time.minute));
  },

  advanceTimeActivity() {
    const activity = this.timeActivity;
    if (!activity || activity.selected === null) return;
    if (!this.timeActivityEngine.nextQuestion()) {
      activity.complete = true;
    } else {
      activity.index = this.timeActivityEngine.currentIndex;
      activity.selected = null;
      activity.clockTime = { hour: 12, minute: 0 };
    }
    this.renderTimeActivity();
  },

  renderTimeActivity() {
    const activity = this.timeActivity;
    const main = document.getElementById('app-main');
    if (!activity || !main) return;
    main.dataset.page = 'telling-time';

    if (activity.complete) {
      main.innerHTML = `
        <div class="max-w-xl mx-auto px-4 py-12 text-center">
          <div class="text-5xl mb-4" aria-hidden="true">🎉</div>
          <h1 tabindex="-1" class="font-ninja text-3xl text-amber-300 font-bold mb-3">Activity complete!</h1>
          <p class="text-white text-xl mb-2">${activity.score} out of ${activity.questions.length} correct</p>
          <p class="text-slate-400 mb-8">${activity.mode.title}</p>
          <div class="flex flex-col sm:flex-row justify-center gap-3">
            <button data-action="time-retry" class="btn-ninja px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold">Play again</button>
            <button data-action="time-menu" class="btn-ninja px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold">Choose another activity</button>
          </div>
        </div>
      `;
      main.querySelector?.('h1')?.focus();
      return;
    }

    const question = activity.questions[activity.index];
    const answered = activity.selected !== null;
    const options = question.options.map(option => {
      const correct = option === question.answer;
      const selected = option === activity.selected;
      const stateClass = answered && selected && correct
        ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
        : answered && selected ? 'border-rose-400 bg-rose-950 text-rose-200' : 'border-slate-600 bg-slate-800 hover:border-amber-400 text-white';
      const content = question.display === 'digital'
        ? TimeTelling.formatClockSvg(option, 128)
        : option;
      return `
        <button type="button" data-action="time-answer" data-answer="${option}" ${answered ? 'disabled' : ''}
                aria-label="${question.display === 'digital' ? `Analogue clock showing ${option}` : option}"
                class="min-h-20 ${question.display === 'digital' ? 'flex items-center justify-center' : 'font-ninja text-2xl'} p-3 rounded-2xl border-2 ${stateClass} shadow-lg transition disabled:cursor-default">
          ${content}
        </button>
      `;
    }).join('');
    const prompt = question.display === 'digital'
      ? `<div class="inline-flex items-center gap-2 rounded-2xl bg-slate-950 border-2 border-sky-500 px-6 py-3 font-mono text-4xl text-sky-300 shadow-lg" aria-label="Digital time ${question.answer}">${question.answer}</div>`
      : question.display === 'interactive'
        ? `<div class="inline-flex items-center gap-2 rounded-2xl bg-slate-950 border-2 border-sky-500 px-6 py-3 font-mono text-4xl text-sky-300 shadow-lg" aria-label="Target time ${question.answer}">${question.answer}</div>`
        : TimeTelling.formatClockSvg(question.answer);
    const interactiveClock = question.display === 'interactive'
      ? answered
        ? `<div class="time-clock-practice">${TimeTelling.formatClockSvg(TimeTelling.formatTime(activity.clockTime.hour, activity.clockTime.minute), 280)}<p class="text-slate-300 text-sm">Your clock showed ${TimeTelling.formatTime(activity.clockTime.hour, activity.clockTime.minute)}.</p></div>`
        : `<div class="time-clock-practice"><p id="time-clock-help" class="text-slate-300 text-sm mb-2">Drag either hand around the clock, or focus it and press the arrow keys. The minute hand moves in five-minute steps.</p>${TimeTelling.formatClockSvg(TimeTelling.formatTime(activity.clockTime.hour, activity.clockTime.minute), 280, true)}<output id="time-clock-current" class="time-clock-current" role="status" aria-live="polite">Your clock shows ${TimeTelling.formatTime(activity.clockTime.hour, activity.clockTime.minute)}.</output><button type="button" data-action="time-submit-clock" class="mt-4 px-6 py-3 rounded-xl bg-amber-400 text-slate-950 font-bold hover:bg-amber-300">Check my clock</button></div>`
      : '';
    const feedback = answered
      ? EducationalFeedback.render({
        correct: activity.selected === question.answer,
        message: activity.selected === question.answer ? question.feedback.correct : question.feedback.incorrect,
        explanation: question.feedback.explanation,
        workedExample: question.feedback.workedExample,
        audioHint: question.feedback.audioHint,
        retryAction: activity.selected === question.answer ? null : 'time-retry-answer',
        continueAction: 'time-next',
        continueLabel: activity.index === activity.questions.length - 1 ? 'See results →' : 'Next question →'
      })
      : '';

    main.innerHTML = `
      <div class="max-w-3xl mx-auto px-4 py-6">
        <div class="flex items-center justify-between gap-3 mb-5">
          <button data-action="time-menu" class="text-sm text-cyan-400 hover:text-cyan-300 font-semibold">← Activities</button>
          <p class="text-sm text-slate-400">${activity.mode.title}</p>
          <button data-action="home" class="text-xs text-slate-400 hover:text-white">🏠 Home</button>
        </div>
        <div class="flex items-center justify-between text-sm text-slate-300 mb-2">
          <span>Question ${activity.index + 1} of ${activity.questions.length}</span>
          <span>Score: ${activity.score}</span>
        </div>
        <progress class="time-activity-progress" aria-label="Activity progress" value="${activity.index + 1}" max="${activity.questions.length}"></progress>
        <section class="rounded-3xl bg-slate-900 border-2 border-slate-700 p-5 sm:p-8 text-center">
          <h1 tabindex="-1" class="font-ninja text-xl sm:text-2xl text-white font-bold mb-5">${question.display === 'digital' ? 'Which analogue clock shows this time?' : question.display === 'interactive' ? 'Set the clock to this time' : 'What digital time does this clock show?'}</h1>
          <div class="flex justify-center mb-6">${prompt}</div>
          ${question.display === 'interactive' ? interactiveClock : `<div class="grid grid-cols-2 gap-3 max-w-xl mx-auto">${options}</div>`}
          ${feedback}
        </section>
      </div>
    `;
    if (question.display === 'interactive' && !answered) this.attachTimeActivityClock();
    const focusSelector = !answered ? 'h1'
      : activity.selected === question.answer ? '[data-action="time-next"]' : '[data-action="time-retry-answer"]';
    main.querySelector?.(focusSelector)?.focus();
  }
});

window.TIME_ACTIVITY_MODES = TIME_ACTIVITY_MODES;
window.TimeTelling = TimeTelling;
