import { readRecipePhoto } from './recipe-photo.mjs';
import { importRecipeUrl } from './recipe-import.mjs';
const PASSWORD_ITERATIONS = 100000;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;
const SESSION_TTL = 30 * 24 * 60 * 60;
const SESSION_COOKIE = 'raven_llama_session';
const MAX_BODY_BYTES = 131072;
const MAX_SPELLING_LISTS = 10;
const MAX_SPELLING_WORDS_PER_LIST = 50;
const MAX_SPELLING_WORD_LENGTH = 100;
const MAX_SPELLING_LIST_NAME_LENGTH = 50;
const MAX_DAILY_CHALLENGE_DAYS = 31;
const MAX_ACTIVITY_HISTORY_ENTRIES = 365;
const BADGE_IDS = new Set([
  'first-steps',
  'activity-explorer',
  'skill-master',
  'curriculum-graduate',
  'stellar-explorer',
  'brain-trailblazer'
]);
const QUEST_STEP_IDS = new Map([
  ['stellar-expedition', ['solar-system-order', 'plant-life-cycle-order']],
  ['brain-power-trail', ['pattern-recognition', 'memory-match', 'code-breaker']]
]);
const QUEST_REWARD_BADGE_IDS = new Map([
  ['stellar-expedition', 'stellar-explorer'],
  ['brain-power-trail', 'brain-trailblazer']
]);
const DAILY_CHALLENGE_ACTIVITY_IDS = new Set([
  'fraction-pizza',
  'maths-number-builder',
  'maths-missing-number',
  'spelling-spelling-sprint',
  'spelling-phonics-trail',
  'spelling-word-explorer',
  'spelling-jungle-jumble',
  'science-solar-system-order',
  'science-plant-life-cycle-order',
  'brain-power-pattern-recognition',
  'brain-power-memory-match',
  'brain-power-code-breaker'
]);
const AVATAR_IDS = new Set(['raven', 'llama', 'hippo', 'owl', 'fire', 'ice', 'lightning', 'shadow', 'nature', 'panda', 'golden', 'fox']);
const BELT_IDS = new Set(['white', 'yellow', 'green', 'blue', 'brown', 'black', 'platinum']);
const COSMETIC_CATALOG = new Map([
  ['sunrise-frame', { price: 5, available: true }],
  ['ocean-frame', { price: 10, available: true }],
  ['galaxy-frame', { price: 15, available: true }]
]);
const BELT_SKILL_PREFIX = /^(white|yellow|green|blue|brown|black|platinum)_/;
const THEME_IDS = new Set(['dark', 'light']);
const LAST_MODULE_IDS = new Set(['learning', 'dojo', 'timetables', 'spelling']);
const SUBJECT_YEAR_IDS = new Set(['maths', 'science', 'english']);
const encoder = new TextEncoder();

function encodeBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeBase64(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers
    }
  });
}

function errorResponse(message, status) {
  return jsonResponse({ error: message }, status);
}

function rateLimitResponse() {
  return jsonResponse({ error: 'Too many requests. Please try again later.' }, 429, {
    'Retry-After': '60'
  });
}

function cookieHeader(value, requestUrl, maxAge = SESSION_TTL) {
  const secure = new URL(requestUrl).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function getCookie(request, name) {
  const cookieHeaderValue = request.headers.get('cookie') || '';
  const prefix = `${name}=`;
  const match = cookieHeaderValue.split(';').map(part => part.trim()).find(part => part.startsWith(prefix));
  return match ? decodeURIComponent(match.slice(prefix.length)) : null;
}

function validUsername(value) {
  if (typeof value !== 'string') return null;
  const username = value.trim();
  if (username.length < 3 || username.length > 32 || !/^[a-zA-Z0-9_]+$/.test(username)) return null;
  return username.toLowerCase();
}

function validPassword(value) {
  return typeof value === 'string' && value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PASSWORD_ITERATIONS }, key, 256);
  return `pbkdf2-sha256$${PASSWORD_ITERATIONS}$${encodeBase64(salt)}$${encodeBase64(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const [algorithm, iterationsValue, saltValue, expectedValue] = storedHash.split('$');
  const iterations = Number(iterationsValue);
  if (algorithm !== 'pbkdf2-sha256' || !Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;

  try {
    const salt = decodeBase64(saltValue);
    const expected = decodeBase64(expectedValue);
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, expected.length * 8);
    const actual = new Uint8Array(bits);
    let difference = actual.length ^ expected.length;
    for (let index = 0; index < Math.min(actual.length, expected.length); index++) difference |= actual[index] ^ expected[index];
    return difference === 0;
  } catch {
    return false;
  }
}

async function hashToken(token) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

function emptyProgress(user) {
  const now = new Date().toISOString();
  return {
    id: user.id,
    name: user.username,
    avatar: 'raven',
    theme: 'light',
    schoolYear: 3,
    subjectYears: {},
    soundEnabled: true,
    speechRate: 1,
    practiceTiming: 'standard',
    dyslexiaFriendly: false,
    lastModule: null,
    currentBelt: 'white',
    stage1PassedBelts: [],
    stage2PassedBelts: [],
    stage3PassedBelts: [],
    passedBelts: [],
    stars: 0,
    skillsProgress: {},
    activityProgress: {},
    activityHistory: [],
    questProgress: {},
    earnedBadges: [],
    ownedCosmetics: [],
    equippedCosmetic: null,
    dailyChallenges: { days: {} },
    endlessHighScores: {},
    spellingLists: [],
    activeSpellingListId: null,
    certificates: [],
    createdAt: now,
    updatedAt: now
  };
}

function sanitizeSpellingLists(value) {
  if (!Array.isArray(value) || value.length > MAX_SPELLING_LISTS) return null;
  const ids = new Set();
  const names = new Set();
  const lists = [];

  for (const list of value) {
    if (!list || typeof list !== 'object' || Array.isArray(list) ||
      typeof list.id !== 'string' || !/^[a-zA-Z0-9_-]{1,36}$/.test(list.id) ||
      typeof list.name !== 'string' || !Array.isArray(list.words) ||
      list.words.length > MAX_SPELLING_WORDS_PER_LIST) return null;

    const id = list.id;
    const name = list.name.trim();
    const normalizedName = name.toLowerCase();
    if (!name || name.length > MAX_SPELLING_LIST_NAME_LENGTH || ids.has(id) || names.has(normalizedName)) return null;
    ids.add(id);
    names.add(normalizedName);

    const words = [];
    const normalizedWords = new Set();
    for (const rawWord of list.words) {
      if (typeof rawWord !== 'string') return null;
      const word = rawWord.trim();
      const normalizedWord = word.toLowerCase();
      if (!word || word.length > MAX_SPELLING_WORD_LENGTH || normalizedWords.has(normalizedWord)) return null;
      normalizedWords.add(normalizedWord);
      words.push(word);
    }

    lists.push({ id, name, words });
  }

  return lists;
}

function sanitizeDailyChallenges(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !value.days || typeof value.days !== 'object' || Array.isArray(value.days)) return null;

  const entries = Object.entries(value.days);
  if (entries.length > MAX_DAILY_CHALLENGE_DAYS) return null;
  const days = {};
  for (const [dayKey, rawDay] of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return null;
    const [year, month, day] = dayKey.split('-').map(Number);
    if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day) return null;
    if (!rawDay || typeof rawDay !== 'object' || Array.isArray(rawDay) ||
      !Array.isArray(rawDay.activityIds) || rawDay.activityIds.length > 4 ||
      !Array.isArray(rawDay.completedActivityIds) || rawDay.completedActivityIds.length > 4 ||
      typeof rawDay.bonusAwarded !== 'boolean') return null;

    const { activityIds, completedActivityIds, bonusAwarded } = rawDay;
    const completedAll = activityIds.length > 0 &&
      completedActivityIds.length === activityIds.length;
    if (activityIds.some(id => typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)) ||
      activityIds.some(id => !DAILY_CHALLENGE_ACTIVITY_IDS.has(id)) ||
      new Set(activityIds).size !== activityIds.length ||
      completedActivityIds.some(id => !activityIds.includes(id)) ||
      new Set(completedActivityIds).size !== completedActivityIds.length ||
      bonusAwarded !== completedAll) return null;

    days[dayKey] = {
      activityIds: [...activityIds],
      completedActivityIds: [...completedActivityIds],
      bonusAwarded
    };
  }
  return { days };
}

function sanitizeQuestProgress(value, previous = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > QUEST_STEP_IDS.size) return null;

  const progress = {};
  for (const [questId, rawQuest] of entries) {
    const stepIds = QUEST_STEP_IDS.get(questId);
    if (!stepIds || !rawQuest || typeof rawQuest !== 'object' || Array.isArray(rawQuest) ||
      !Array.isArray(rawQuest.completedStepIds) || rawQuest.completedStepIds.length > stepIds.length ||
      rawQuest.completedStepIds.some((stepId, index) => stepIds[index] !== stepId)) {
      return null;
    }
    if (rawQuest.completedStepIds.length) {
      progress[questId] = { completedStepIds: [...rawQuest.completedStepIds] };
    }
  }

  for (const [questId, previousQuest] of Object.entries(previous)) {
    const previousStepIds = previousQuest?.completedStepIds || [];
    const requestedStepIds = progress[questId]?.completedStepIds || [];
    if (requestedStepIds.length < previousStepIds.length ||
      previousStepIds.some((stepId, index) => requestedStepIds[index] !== stepId)) {
      return null;
    }
    if (previousStepIds.length && !progress[questId]) {
      progress[questId] = { completedStepIds: [...previousStepIds] };
    }
  }
  return progress;
}

function sanitizeActivityHistory(value) {
  if (!Array.isArray(value) || value.length > MAX_ACTIVITY_HISTORY_ENTRIES) return null;
  const history = [];
  for (const sample of value) {
    if (!sample || typeof sample !== 'object' || Array.isArray(sample) ||
      typeof sample.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(sample.date) ||
      typeof sample.activityId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(sample.activityId) ||
      typeof sample.title !== 'string' || !sample.title.trim() ||
      typeof sample.subject !== 'string' || !sample.subject.trim() ||
      !['quiz', 'game'].includes(sample.kind) ||
      !Number.isFinite(sample.score) || sample.score < 0 ||
      (sample.total !== null &&
        (!Number.isFinite(sample.total) || sample.total <= 0 || sample.score > sample.total)) ||
      (sample.skillId !== null &&
        (typeof sample.skillId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(sample.skillId)))) return null;

    const [year, month, day] = sample.date.split('-').map(Number);
    if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day) return null;

    const hasCorrectAnswers = sample.correctAnswers !== null;
    const hasTotalAnswers = sample.totalAnswers !== null;
    if (hasCorrectAnswers !== hasTotalAnswers ||
      (hasCorrectAnswers &&
        (sample.kind !== 'quiz' ||
          !Number.isSafeInteger(sample.correctAnswers) || sample.correctAnswers < 0 ||
          !Number.isSafeInteger(sample.totalAnswers) || sample.totalAnswers <= 0 ||
          sample.correctAnswers > sample.totalAnswers))) return null;

    history.push({
      date: sample.date,
      activityId: sample.activityId,
      title: sample.title.trim().slice(0, 100),
      subject: sample.subject.trim().slice(0, 50),
      skillId: sample.skillId,
      kind: sample.kind,
      score: Math.min(1000000000, Math.floor(sample.score * 100) / 100),
      total: sample.total === null
        ? null
        : Math.min(1000000000, Math.floor(sample.total * 100) / 100),
      correctAnswers: hasCorrectAnswers ? Math.min(sample.correctAnswers, 1000000000) : null,
      totalAnswers: hasTotalAnswers ? Math.min(sample.totalAnswers, 1000000000) : null,
      ...(sample.activityId === 'science-virtual-lab' ? {
        kind: 'game', total: null, correctAnswers: null, totalAnswers: null
      } : {})
    });
  }
  return history;
}

function sanitizeProgress(input, user, previous) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const base = previous || emptyProgress(user);
  const spellingLists = sanitizeSpellingLists(
    Object.hasOwn(input, 'spellingLists') ? input.spellingLists : (base.spellingLists || [])
  );
  if (!spellingLists) return null;
  const dailyChallenges = sanitizeDailyChallenges(
    Object.hasOwn(input, 'dailyChallenges') ? input.dailyChallenges : (base.dailyChallenges || { days: {} })
  );
  if (!dailyChallenges) return null;
  const previousQuestProgress = sanitizeQuestProgress(base.questProgress || {}) || {};
  const spellingListIds = new Set(spellingLists.map(list => list.id));
  const requestedActiveListId = Object.hasOwn(input, 'activeSpellingListId')
    ? input.activeSpellingListId
    : (base.activeSpellingListId || null);
  if (requestedActiveListId !== null && typeof requestedActiveListId !== 'string') return null;
  if (Object.hasOwn(input, 'activeSpellingListId') &&
    requestedActiveListId !== null && !spellingListIds.has(requestedActiveListId)) {
    return null;
  }
  const activeSpellingListId = spellingListIds.has(requestedActiveListId) ? requestedActiveListId : null;
  const stringArray = value => Array.isArray(value)
    ? value.filter(item => typeof item === 'string' && item.length <= 64).slice(0, 32)
    : [];
  const rawSkills = input.skillsProgress && typeof input.skillsProgress === 'object' && !Array.isArray(input.skillsProgress)
    ? input.skillsProgress
    : {};
  const skillsProgress = {};

  for (const [skillId, rawStat] of Object.entries(rawSkills).slice(0, 100)) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(skillId) || !rawStat || typeof rawStat !== 'object') continue;
    const integer = key => Number.isFinite(rawStat[key]) ? Math.max(0, Math.min(1000000000, Math.floor(rawStat[key]))) : 0;
    skillsProgress[skillId] = {
      correct: integer('correct'),
      total: integer('total'),
      bestScore: integer('bestScore'),
      timesTrained: integer('timesTrained'),
      stars: integer('stars')
    };
  }

  const rawActivities = input.activityProgress && typeof input.activityProgress === 'object' && !Array.isArray(input.activityProgress)
    ? input.activityProgress
    : {};
  const activityProgress = {};
  for (const [activityId, rawStat] of Object.entries(rawActivities).slice(0, 100)) {
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(activityId) || !rawStat || typeof rawStat !== 'object' || Array.isArray(rawStat)) continue;
    if (!['quiz', 'game'].includes(rawStat.kind) || typeof rawStat.title !== 'string' || typeof rawStat.subject !== 'string') continue;
    const number = key => Number.isFinite(rawStat[key])
      ? Math.max(0, Math.min(1000000000, Math.floor(rawStat[key] * 100) / 100))
      : 0;
    const answerCount = key => Number.isSafeInteger(rawStat[key])
      ? Math.max(0, Math.min(1000000000, rawStat[key]))
      : 0;
    const totalAnswers = answerCount('totalAnswers');
    activityProgress[activityId] = {
      title: rawStat.title.slice(0, 100),
      subject: rawStat.subject.slice(0, 50),
      skillId: typeof rawStat.skillId === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(rawStat.skillId)
        ? rawStat.skillId
        : null,
      kind: rawStat.kind,
      scoreUnit: ['questions', 'points', 'rounds', 'time'].includes(rawStat.scoreUnit) ? rawStat.scoreUnit : 'points',
      bestScore: number('bestScore'),
      bestTotal: Number.isFinite(rawStat.bestTotal) && rawStat.bestTotal > 0
        ? Math.min(1000000000, Math.floor(rawStat.bestTotal * 100) / 100)
        : null,
      correct: number('correct'),
      total: number('total'),
      correctAnswers: Math.min(answerCount('correctAnswers'), totalAnswers),
      totalAnswers,
      timesPlayed: Number.isFinite(rawStat.timesPlayed)
        ? Math.max(0, Math.min(1000000000, Math.floor(rawStat.timesPlayed)))
        : 0,
      ...(activityId === 'science-virtual-lab' ? {
        kind: 'game', scoreUnit: 'points', bestTotal: null,
        correct: 0, total: 0, correctAnswers: 0, totalAnswers: 0
      } : {})
    };
  }
  const questProgress = sanitizeQuestProgress(
    Object.hasOwn(input, 'questProgress') ? input.questProgress : previousQuestProgress,
    previousQuestProgress
  );
  if (!questProgress) return null;
  const activityHistory = sanitizeActivityHistory(
    Object.hasOwn(input, 'activityHistory') ? input.activityHistory : (base.activityHistory || [])
  );
  if (!activityHistory) return null;

  const rawEndlessHighScores = input.endlessHighScores && typeof input.endlessHighScores === 'object' && !Array.isArray(input.endlessHighScores)
    ? input.endlessHighScores
    : {};
  const endlessHighScores = Object.fromEntries(Object.entries(rawEndlessHighScores)
    .filter(([id, score]) => (id === 'timetables' || BELT_IDS.has(id)) && Number.isFinite(score) && score >= 0)
    .map(([id, score]) => [id, Math.min(1000000000, Math.floor(score))]));

  const certificates = Array.isArray(input.certificates)
    ? input.certificates.slice(0, 100).map(certificate => ({
      id: typeof certificate?.id === 'string' ? certificate.id.slice(0, 80) : '',
      beltId: typeof certificate?.beltId === 'string' ? certificate.beltId.slice(0, 32) : '',
      beltName: typeof certificate?.beltName === 'string' ? certificate.beltName.slice(0, 80) : '',
      stage: typeof certificate?.stage === 'string' ? certificate.stage.slice(0, 80) : '',
      score: typeof certificate?.score === 'string' ? certificate.score.slice(0, 32) : '',
      date: typeof certificate?.date === 'string' ? certificate.date.slice(0, 40) : ''
    }))
    : [];
  const passedBelts = stringArray(input.passedBelts);
  const earnedBadges = new Set(
    (Array.isArray(base.earnedBadges) ? base.earnedBadges : []).filter(id => BADGE_IDS.has(id))
  );
  const playedActivityCount = Object.values(activityProgress).filter(stat => stat.timesPlayed > 0).length;
  const masteredSkillCount = Object.values(skillsProgress)
    .filter(stat => stat.timesTrained > 0 && stat.bestScore >= 10).length;
  const graduatedBeltCount = new Set(passedBelts.filter(id => BELT_IDS.has(id))).size;
  if (playedActivityCount >= 1) earnedBadges.add('first-steps');
  if (playedActivityCount >= 5) earnedBadges.add('activity-explorer');
  if (masteredSkillCount >= 1) earnedBadges.add('skill-master');
  if (graduatedBeltCount >= 1) earnedBadges.add('curriculum-graduate');
  for (const [questId, badgeId] of QUEST_REWARD_BADGE_IDS) {
    if (questProgress[questId]?.completedStepIds.length === QUEST_STEP_IDS.get(questId).length) {
      earnedBadges.add(badgeId);
    }
  }
  const ownedCosmetics = [...new Set(
    (Array.isArray(base.ownedCosmetics) ? base.ownedCosmetics : []).filter(id => COSMETIC_CATALOG.has(id))
  )];
  const requestedEquippedCosmetic = Object.hasOwn(input, 'equippedCosmetic')
    ? input.equippedCosmetic
    : (base.equippedCosmetic || null);
  if (requestedEquippedCosmetic !== null &&
    (typeof requestedEquippedCosmetic !== 'string' || !ownedCosmetics.includes(requestedEquippedCosmetic))) {
    return null;
  }
  const equippedCosmetic = requestedEquippedCosmetic;
  const avatarValue = typeof input.avatar === 'string' ? input.avatar : input.avatar?.id;
  const schoolYear = Number.isInteger(input.schoolYear) && input.schoolYear >= 0 && input.schoolYear <= 12
    ? input.schoolYear
    : Number.isInteger(base.schoolYear) && base.schoolYear >= 0 && base.schoolYear <= 12
      ? base.schoolYear
      : 3;
  const rawSubjectYears = input.subjectYears && typeof input.subjectYears === 'object' && !Array.isArray(input.subjectYears)
    ? input.subjectYears
    : base.subjectYears;
  const subjectYears = Object.fromEntries(Object.entries(rawSubjectYears || {}).filter(([subject, year]) =>
    SUBJECT_YEAR_IDS.has(subject) && Number.isInteger(year) && year >= 0 && year <= 12
  ));

  return {
    ...base,
    id: user.id,
    name: user.username,
    avatar: AVATAR_IDS.has(avatarValue) ? avatarValue : 'raven',
    theme: THEME_IDS.has(input.theme) ? input.theme : (THEME_IDS.has(base.theme) ? base.theme : 'light'),
    schoolYear,
    subjectYears,
    soundEnabled: typeof input.soundEnabled === 'boolean' ? input.soundEnabled : base.soundEnabled !== false,
    speechRate: Number.isFinite(input.speechRate) && input.speechRate >= 0.75 && input.speechRate <= 1.25
      ? input.speechRate
      : Number.isFinite(base.speechRate) && base.speechRate >= 0.75 && base.speechRate <= 1.25
        ? base.speechRate
        : 1,
    practiceTiming: ['standard', 'relaxed'].includes(input.practiceTiming)
      ? input.practiceTiming
      : base.practiceTiming === 'relaxed' ? 'relaxed' : 'standard',
    dyslexiaFriendly: typeof input.dyslexiaFriendly === 'boolean'
      ? input.dyslexiaFriendly
      : base.dyslexiaFriendly === true,
    lastModule: LAST_MODULE_IDS.has(input.lastModule) ? input.lastModule : (LAST_MODULE_IDS.has(base.lastModule) ? base.lastModule : null),
    currentBelt: BELT_IDS.has(input.currentBelt) ? input.currentBelt : base.currentBelt,
    stage1PassedBelts: stringArray(input.stage1PassedBelts),
    stage2PassedBelts: stringArray(input.stage2PassedBelts),
    stage3PassedBelts: stringArray(input.stage3PassedBelts),
    passedBelts,
    stars: Number.isFinite(input.stars) ? Math.max(0, Math.min(1000000000, Math.floor(input.stars))) : 0,
    skillsProgress,
    activityProgress,
    activityHistory,
    questProgress,
    earnedBadges: [...earnedBadges],
    ownedCosmetics,
    equippedCosmetic,
    dailyChallenges,
    endlessHighScores,
    spellingLists,
    activeSpellingListId,
    certificates,
    createdAt: base.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function getLeaderboardScore(scope, profile) {
  const skills = profile?.skillsProgress && typeof profile.skillsProgress === 'object'
    ? profile.skillsProgress
    : {};
  if (scope === 'all' || scope === 'learning') {
    return Number.isFinite(profile?.stars) ? Math.max(0, Math.floor(profile.stars)) : 0;
  }
  if (scope === 'maths') {
    return Object.entries(skills).reduce((total, [skillId, stat]) => {
      if (!BELT_SKILL_PREFIX.test(skillId)) return total;
      return total + Math.max(0, Math.min(10, Math.floor(Number(stat?.bestScore) || 0)));
    }, 0);
  }
  if (scope === 'times_tables') {
    return Math.max(0, Math.min(33, Math.floor(Number(skills.timetable_practice?.bestScore) || 0)));
  }
  const beltId = scope.slice('belt:'.length);
  return Object.entries(skills).reduce((total, [skillId, stat]) => {
    if (!skillId.startsWith(`${beltId}_`)) return total;
    return total + Math.max(0, Math.min(10, Math.floor(Number(stat?.bestScore) || 0)));
  }, 0);
}

async function readJson(request, limit = MAX_BODY_BYTES) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return undefined;
  const chunks = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        try {
          await reader.cancel();
        } catch {}
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function originIsAllowed(request) {
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) return false;
    } catch {
      return false;
    }
  }
  return request.headers.get('sec-fetch-site') !== 'cross-site';
}

async function getAuthenticatedUser(request, store) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  return store.findSession(await hashToken(token), Date.now());
}

function normalizeLabExploration(profile) {
  const lab = profile.activityProgress?.['science-virtual-lab'];
  return {
    ...profile,
    ...(lab ? { activityProgress: { ...profile.activityProgress, 'science-virtual-lab': {
      ...lab, kind: 'game', scoreUnit: 'points', bestTotal: null,
      correct: 0, total: 0, correctAnswers: 0, totalAnswers: 0
    } } } : {}),
    ...(Array.isArray(profile.activityHistory) ? { activityHistory: profile.activityHistory.map(sample =>
      sample?.activityId === 'science-virtual-lab'
        ? { ...sample, kind: 'game', total: null, correctAnswers: null, totalAnswers: null } : sample)
    } : {})
  };
}

async function startSession(request, store, user, profile, status = 200) {
  profile = normalizeLabExploration(profile || emptyProgress(user));
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  const expiresAt = Date.now() + SESSION_TTL * 1000;
  await store.createSession({ tokenHash: await hashToken(token), userId: user.id, expiresAt });
  return jsonResponse({ user: { id: user.id, username: user.username, parentPinEnabled: Boolean(user.parentPinHash) }, profile }, status, {
    'Set-Cookie': cookieHeader(token, request.url)
  });
}

function sanitizeRecipe(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const text = (key, max, required = false) => {
    if (typeof value[key] !== 'string') return null;
    const result = value[key].trim();
    return result.length <= max && (!required || result.length) ? result : null;
  };
  const title = text('title', 120, true);
  const category = text('category', 80);
  const ingredients = text('ingredients', 12000, true);
  const instructions = text('instructions', 20000, true);
  const notes = text('notes', 20000);
  const servings = text('servings', 80);
  const time = text('time', 80);
  const sourceUrl = text('sourceUrl', 2048);
  const photo = text('photo', 90000);
  const visibility = value.visibility === undefined ? (value.public ? 'public' : 'private') : value.visibility;
  if (!['public','family','private'].includes(visibility) || (visibility === 'public') !== value.public) return null;
  const primaryRecipeId = value.primaryRecipeId === undefined ? '' : value.primaryRecipeId;
  if (typeof primaryRecipeId !== 'string' || (primaryRecipeId && !/^[0-9a-f-]{36}$/i.test(primaryRecipeId))) return null;
  const duration = key => value[key] === undefined || value[key] === null ? null : Number.isInteger(value[key]) && value[key] >= 0 && value[key] <= 10080 ? value[key] : NaN;
  const prepMinutes = duration('prepMinutes'), cookMinutes = duration('cookMinutes'), totalMinutes = duration('totalMinutes');
  if ([prepMinutes, cookMinutes, totalMinutes].some(Number.isNaN)) return null;
  if ([title, category, ingredients, instructions, notes, servings, time, sourceUrl, photo].some(v => v === null) || typeof value.public !== 'boolean') return null;
  if (sourceUrl) {
    try { if (!['http:', 'https:'].includes(new URL(sourceUrl).protocol)) return null; } catch { return null; }
  }
  const tags = value.tags === undefined ? [] : value.tags;
  if (!Array.isArray(tags) || tags.length > 30 || tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 50)) return null;
  const sources = value.sources === undefined ? (sourceUrl ? [{ label: '', url: sourceUrl }] : []) : value.sources;
  if (!Array.isArray(sources) || sources.length > 30) return null;
  for (const source of sources) {
    if (!source || typeof source !== 'object' || typeof source.label !== 'string' || typeof source.url !== 'string' || source.label.length > 200 || source.url.length > 2048 || (!source.label.trim() && !source.url.trim())) return null;
    if (source.url) { try { if (!['http:', 'https:'].includes(new URL(source.url).protocol)) return null; } catch { return null; } }
  }
  const lineNotes = value.lineNotes === undefined ? [] : value.lineNotes;
  if (!Array.isArray(lineNotes) || lineNotes.length > 100) return null;
  const seenNotes = new Set();
  for (const entry of lineNotes) {
    if (!entry || !['ingredients', 'instructions'].includes(entry.section) || typeof entry.line !== 'string' || typeof entry.note !== 'string' || !entry.note.trim() || entry.note.length > 1000) return null;
    const matching = (entry.section === 'ingredients' ? ingredients : instructions).split('\n').filter(line => line.trim() === entry.line);
    const key = `${entry.section}\n${entry.line}`;
    if (matching.length !== 1 || seenNotes.has(key)) return null;
    seenNotes.add(key);
  }
  if (photo && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)) return null;
  return { title, category, ingredients, instructions, notes, servings, time, prepMinutes, cookMinutes, totalMinutes, sourceUrl, photo, visibility, primaryRecipeId, public: value.public, tags: tags.map(tag => tag.trim()), sources: sources.map(source => ({ label: source.label.trim(), url: source.url.trim() })), lineNotes: lineNotes.map(entry => ({ section: entry.section, line: entry.line, note: entry.note.trim() })) };
}
function sanitizeMealPlan(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  if (typeof value.title !== 'string' || !value.title.trim() || value.title.trim().length > 100 || !validDate(value.weekStart) || !Array.isArray(value.entries) || value.entries.length > 100) return null;
  const entries = [];
  for (const entry of value.entries) {
    if (!entry || !validDate(entry.date) || typeof entry.meal !== 'string' || !entry.meal.trim() || entry.meal.trim().length > 40 || typeof entry.text !== 'string' || entry.text.length > 200 || typeof entry.recipeId !== 'string' || (entry.recipeId && !/^[0-9a-f-]{36}$/i.test(entry.recipeId)) || (!entry.recipeId && !entry.text.trim())) return null;
    if (entry.recipeId && entry.text.trim()) return null;
    entries.push({ date: entry.date, meal: entry.meal.trim(), text: entry.text.trim(), recipeId: entry.recipeId });
  }
  return { title: value.title.trim(), weekStart: value.weekStart, entries };
}
const mealPlanResult = row => ({ id: row.id, ...JSON.parse(row.planJson), version: row.version, permission: row.permission, ownerName: row.ownerName, updatedAt: row.updatedAt });
export async function handleAccountRequest(request, store, options = {}) {
  const { pathname, searchParams } = new URL(request.url);
  const { rateLimit } = options;
  if (pathname === '/api/profiles') return errorResponse('Not found', 404);

  if (pathname === '/api/leaderboards' && request.method === 'GET') {
    const scope = searchParams.get('scope');
    const beltId = scope?.startsWith('belt:') ? scope.slice('belt:'.length) : null;
    if (!scope || !['all', 'learning', 'maths', 'times_tables'].includes(scope) && !BELT_IDS.has(beltId)) {
      return errorResponse('Invalid leaderboard scope', 400);
    }
    const entries = (await store.getLeaderboardProfiles())
      .map(({ username, profile }) => ({ username, score: getLeaderboardScore(scope, profile) }))
      .filter(entry => entry.score > 0)
      .sort((first, second) => second.score - first.score || first.username.localeCompare(second.username))
      .slice(0, 10);
    return jsonResponse({ entries });
  }

  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  if (isMutation && !originIsAllowed(request)) return errorResponse('Request origin is not allowed', 403);

  const planRoute = pathname.match(/^\/api\/meal-plans(?:\/([0-9a-f-]{36}))?(?:\/(members)(?:\/([0-9a-f-]{36}))?)?$/i);
  if (planRoute) {
    const user = await getAuthenticatedUser(request, store); if (!user) return errorResponse('Sign in to use meal plans', 401);
    const [, id, action, memberId] = planRoute;
    if (!id && !action && request.method === 'GET') return jsonResponse({ plans: (await store.listMealPlans(user.id)).map(mealPlanResult) });
    if (!id && !action && request.method === 'POST') {
      const body = await readJson(request); const data = sanitizeMealPlan(body); if (!data) return errorResponse('Please check the meal plan fields', 400);
      for (const entry of data.entries) if (entry.recipeId && !(await store.canViewRecipe(entry.recipeId, user.id))) return errorResponse('Recipe not found', 404);
      const planId = crypto.randomUUID(); await store.createMealPlan(planId, user.id, data); return jsonResponse({ plan: mealPlanResult(await store.getMealPlan(planId, user.id)) }, 201);
    }
    if (!id) return errorResponse('Not found', 404);
    const row = await store.getMealPlan(id, user.id); if (!row) return errorResponse('Meal plan not found', 404);
    if (!action && request.method === 'GET') return jsonResponse({ plan: mealPlanResult(row) });
    if (!action && request.method === 'PUT') {
      if (row.permission === 'view') return errorResponse('You can only view this plan', 403);
      const body = await readJson(request); const data = sanitizeMealPlan(body); if (!data || !Number.isInteger(body.version) || body.version < 1) return errorResponse('Please check the meal plan fields', 400);
      const existing = new Set(JSON.parse(row.planJson).entries.map(entry => entry.recipeId).filter(Boolean));
      for (const entry of data.entries) if (entry.recipeId && !existing.has(entry.recipeId) && !(await store.canViewRecipe(entry.recipeId, user.id))) return errorResponse('Recipe not found', 404);
      if (!(await store.updateMealPlan(id, user.id, data, body.version))) return errorResponse('This plan changed. Reload it before saving.', 409);
      return jsonResponse({ plan: mealPlanResult(await store.getMealPlan(id, user.id)) });
    }
    if (!action && request.method === 'DELETE') return await store.deleteMealPlan(id, user.id) ? jsonResponse({ ok: true }) : errorResponse('Only the owner can delete a plan', 403);
    if (row.permission !== 'owner') return errorResponse('Only the owner can manage sharing', 403);
    if (action === 'members' && !memberId && request.method === 'GET') return jsonResponse({ members: await store.listMealPlanMembers(id, user.id) });
    if (action === 'members' && memberId && request.method === 'PUT') { const body = await readJson(request); if (!body || !['view','edit'].includes(body.permission)) return errorResponse('Choose view or edit access', 400); return await store.updateMealPlanMember(id, user.id, memberId, body.permission) ? jsonResponse({ ok: true }) : errorResponse('Family member not found', 404); }
    if (action === 'members' && memberId && request.method === 'DELETE') return await store.removeMealPlanMember(id, user.id, memberId) ? jsonResponse({ ok: true }) : errorResponse('Member not found', 404);
    return errorResponse('Not found', 404);
  }
  if (pathname === '/api/family/accept' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store); if (!user) return errorResponse('Sign in to join a family', 401);
    if (await store.getFamily(user.id)) return errorResponse('Leave your current family before joining another', 409);
    const body = await readJson(request); if (!body || typeof body.token !== 'string' || !/^[0-9a-f]{64}$/.test(body.token)) return errorResponse('Invalid invitation', 400);
    return await store.acceptFamilyInvite(await hashToken(body.token), user.id, Date.now()) ? jsonResponse({ ok:true }) : errorResponse('Invitation expired, used, or revoked', 404);
  }
  if (pathname === '/api/family' || pathname === '/api/family/invitations' || pathname === '/api/family/leave' || /^\/api\/family\/members\/[0-9a-f-]{36}$/i.test(pathname)) {
    const user = await getAuthenticatedUser(request, store); if (!user) return errorResponse('Sign in to use family sharing', 401);
    let family = await store.getFamily(user.id);
    if (pathname === '/api/family' && request.method === 'GET') return jsonResponse({ family: family ? { ...family, members: await store.listFamilyMembers(family.id) } : null });
    if (pathname === '/api/family' && request.method === 'POST') {
      if (family) return errorResponse('You already belong to a family', 409);
      const body = await readJson(request); if (!body || typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) return errorResponse('Enter a family name', 400);
      const id = crypto.randomUUID(); try { await store.createFamily(id, body.name.trim(), user.id); } catch (error) { if (await store.getFamily(user.id)) return errorResponse('You already belong to a family', 409); throw error; }
      family = await store.getFamily(user.id); return jsonResponse({ family: { ...family, members: await store.listFamilyMembers(id) } }, 201);
    }
    if (!family) return errorResponse('Family not found', 404);
    if (pathname === '/api/family/leave' && request.method === 'POST') return await store.leaveFamily(family.id,user.id) ? jsonResponse({ ok:true }) : errorResponse('The owner must delete the family instead', 403);
    if (pathname === '/api/family' && request.method === 'DELETE') return await store.deleteFamily(family.id,user.id) ? jsonResponse({ ok:true }) : errorResponse('Only the owner can delete the family', 403);
    if (family.role !== 'owner') return errorResponse('Only the family owner can manage invitations and members', 403);
    if (pathname === '/api/family/invitations' && request.method === 'POST') {
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join(''); const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      await store.createFamilyInvite(family.id,user.id,await hashToken(token),expiresAt); return jsonResponse({ token, expiresAt },201);
    }
    if (pathname === '/api/family/invitations' && request.method === 'DELETE') { await store.revokeFamilyInvites(family.id,user.id); return jsonResponse({ ok:true }); }
    const member = pathname.match(/^\/api\/family\/members\/([0-9a-f-]{36})$/i);
    if (member && request.method === 'DELETE') return await store.removeFamilyMember(family.id,user.id,member[1]) ? jsonResponse({ ok:true }) : errorResponse('Family member not found',404);
    return errorResponse('Not found',404);
  }
  if (pathname === '/api/recipes/photo' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Sign in to read a recipe photo', 401);
    if (!options.ai) return errorResponse('Cloud photo reading is not configured on this server.', 503);
    const body = await readJson(request, 1100000);
    if (body === null) return errorResponse('Photo is too large', 413);
    if (!body || typeof body.image !== 'string' || body.image.length > 1000000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(body.image)) return errorResponse('Choose a valid JPEG, PNG or WebP photo.', 400);
    const day = new Date().toISOString().slice(0, 10);
    if (!(await store.consumeRecipePhotoQuota(day))) return errorResponse('The site-wide limit of five cloud photo imports for today has been reached. Try the free on-device option.', 429);
    try { return jsonResponse({ recipe: await readRecipePhoto(options.ai, body.image) }); }
    catch { return errorResponse('Cloud photo reading could not complete. Try a clearer photo or the on-device option.', 502); }
  }
  if (pathname === '/api/recipes/import' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Sign in to import recipes', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body.url !== 'string') return errorResponse('Enter a recipe URL.', 400);
    try { return jsonResponse(await importRecipeUrl(body.url)); }
    catch (error) { return errorResponse(error.message, 400); }
  }
  const makePrimaryMatch = pathname.match(/^\/api\/recipes\/([0-9a-f-]{36})\/create-primary$/i);
  if (makePrimaryMatch && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store); if (!user) return errorResponse('Sign in to manage recipes', 401);
    const original = await store.getOwnedRecipe(makePrimaryMatch[1], user.id); if (!original) return errorResponse('Recipe not found', 404);
    const rootId = original.primaryRecipeId || makePrimaryMatch[1];
    const root = await store.getOwnedRecipe(rootId, user.id); if (!root || root.primaryRecipeId) return errorResponse('Recipe family is unavailable', 409);
    const id = crypto.randomUUID(); const custom = { ...original, primaryRecipeId: '' };
    await store.createRecipePrimary(id, rootId, user.id, custom);
    return jsonResponse({ recipe: { ...custom, id, author:user.username, mine:true } }, 201);
  }
  const favouriteMatch = pathname.match(/^\/api\/recipes\/([0-9a-f-]{36})\/favourite$/i);
  if (favouriteMatch && ['PUT','DELETE'].includes(request.method)) {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Sign in to manage favourites', 401);
    if (request.method === 'PUT') return await store.setRecipeFavourite(favouriteMatch[1], user.id) ? jsonResponse({ favourite: true }) : errorResponse('Recipe not found', 404);
    await store.removeRecipeFavourite(favouriteMatch[1], user.id); return jsonResponse({ favourite: false });
  }
  const recipeMatch = pathname.match(/^\/api\/recipes(?:\/([0-9a-f-]{36}))?$/i);
  if (recipeMatch) {
    const user = await getAuthenticatedUser(request, store);
    const id = recipeMatch[1];
    if (!id && request.method === 'GET') {
      const offsetValue = searchParams.get('offset') || '0';
      if (!/^\d{1,7}$/.test(offsetValue)) return errorResponse('Invalid recipe offset', 400);
      const offset = Number(offsetValue);
      const rows = await store.listRecipes(user?.id, offset);
      return jsonResponse({ recipes: rows.map(row => ({ ...JSON.parse(row.recipeJson), id: row.id, author: row.username, mine: row.accountId === user?.id, favourite: Boolean(row.favourite) })), nextOffset: rows.length === 100 ? offset + 100 : null });
    }
    if (!user) return errorResponse('Sign in to manage recipes', 401);
    if ((!id && request.method === 'POST') || (id && request.method === 'PUT')) {
      if (id && !(await store.ownsRecipe(id, user.id))) return errorResponse('Recipe not found', 404);
      const body = await readJson(request);
      if (body === null) return errorResponse('Request is too large', 413);
      const recipe = sanitizeRecipe(body);
      if (!recipe) return errorResponse('Please check the recipe fields', 400);
      if (recipe.visibility === 'family' && !(await store.getFamily(user.id))) return errorResponse('Join a family before sharing a recipe with family', 400);
      if (recipe.primaryRecipeId) {
        if (id === recipe.primaryRecipeId) return errorResponse('A recipe cannot be its own primary', 400);
        const primary = await store.getOwnedRecipe(recipe.primaryRecipeId, user.id);
        if (!primary || primary.primaryRecipeId) return errorResponse('Choose one of your primary recipes', 400);
        if (id && await store.hasRecipeVariants(id, user.id)) return errorResponse('Move this recipe’s variants before changing its primary', 409);
      }
      const recipeId = id || crypto.randomUUID();
      await store.saveRecipe(recipeId, user.id, recipe);
      return jsonResponse({ recipe: { ...recipe, id: recipeId, author: user.username, mine: true } }, id ? 200 : 201);
    }
    if (id && request.method === 'DELETE') {
      if (await store.hasRecipeVariants(id, user.id)) return errorResponse('Move or delete this recipe’s variants first', 409);
      return await store.deleteRecipe(id, user.id) ? jsonResponse({ ok: true }) : errorResponse('Recipe not found', 404);
    }
    return errorResponse('Not found', 404);
  }
  if (pathname === '/api/auth/session' && request.method === 'GET') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const storedProfile = await store.getProgress(user.id) || emptyProgress(user);
    const profile = normalizeLabExploration(storedProfile);
    const storedUser = await store.findUserById(user.id);
    return jsonResponse({ user: { id: user.id, username: user.username, parentPinEnabled: Boolean(storedUser?.parentPinHash) }, profile });
  }

  if (pathname === '/api/auth/parent-verify' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    if (rateLimit && !(await rateLimit({ action: 'parent-verify', userId: user.id }))) return rateLimitResponse();
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return errorResponse('Invalid verification', 400);
    const storedUser = await store.findUserById(user.id);
    const pinAttempt = storedUser?.parentPinHash && typeof body.pin === 'string' && /^\d{4,6}$/.test(body.pin)
      ? await verifyPassword(body.pin, storedUser.parentPinHash)
      : false;
    const passwordAttempt = typeof body.password === 'string' && validPassword(body.password)
      ? await verifyPassword(body.password, storedUser.passwordHash)
      : false;
    if (!pinAttempt && !passwordAttempt) {
      return errorResponse('Parent verification failed', 401);
    }
    const token = getCookie(request, SESSION_COOKIE);
    await store.markParentVerified(await hashToken(token), Date.now() + 5 * 60 * 1000);
    return jsonResponse({ ok: true, validUntil: Date.now() + 5 * 60 * 1000 });
  }

  if (pathname === '/api/auth/parent-pin' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    const storedUser = await store.findUserById(user.id);
    if (!body || typeof body !== 'object' || typeof body.password !== 'string' ||
      !(await verifyPassword(body.password, storedUser.passwordHash))) return errorResponse('Password is incorrect', 401);
    if (body.pin !== null && (typeof body.pin !== 'string' || !/^\d{4,6}$/.test(body.pin))) {
      return errorResponse('PIN must be 4-6 digits', 400);
    }
    await store.updateParentPin(user.id, body.pin === null ? null : await hashPassword(body.pin));
    return jsonResponse({ parentPinEnabled: body.pin !== null });
  }

  if (pathname === '/api/auth/register' && request.method === 'POST') {
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object') return errorResponse('Invalid request body', 400);
    const username = validUsername(body.username);
    if (!username) return errorResponse('Username must be 3-32 letters, numbers, or underscores', 400);
    if (!validPassword(body.password)) return errorResponse('Password must be 12-128 characters', 400);
    if (rateLimit && !(await rateLimit({ action: 'register', username }))) return rateLimitResponse();

    const user = {
      id: crypto.randomUUID(),
      username,
      passwordHash: await hashPassword(body.password),
      createdAt: new Date().toISOString()
    };
    try {
      await store.createUser(user);
    } catch (error) {
      if (error?.code === 'USERNAME_TAKEN') return errorResponse('That username is already taken', 409);
      throw error;
    }
    const profile = emptyProgress(user);
    await store.saveProgress(user.id, profile);
    return startSession(request, store, user, profile, 201);
  }

  if (pathname === '/api/auth/login' && request.method === 'POST') {
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || typeof body.password !== 'string' || body.password.length > PASSWORD_MAX_LENGTH) {
      return errorResponse('Invalid username or password', 401);
    }
    const username = validUsername(body.username);
    if (username && rateLimit && !(await rateLimit({ action: 'login', username }))) return rateLimitResponse();
    const user = username ? await store.findUserByUsername(username) : null;
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return errorResponse('Invalid username or password', 401);
    }
    const profile = await store.getProgress(user.id) || emptyProgress(user);
    return startSession(request, store, user, profile);
  }

  if (pathname === '/api/auth/logout' && request.method === 'POST') {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) await store.deleteSession(await hashToken(token));
    return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', request.url, 0) });
  }

  if (pathname === '/api/auth/password' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || typeof body.currentPassword !== 'string' || !validPassword(body.newPassword)) {
      return errorResponse('New password must be 12-128 characters', 400);
    }
    const storedUser = await store.findUserById(user.id);
    if (!(await verifyPassword(body.currentPassword, storedUser.passwordHash))) return errorResponse('Current password is incorrect', 401);
    await store.updatePassword(user.id, await hashPassword(body.newPassword));
    await store.deleteSessionsForUser(user.id);
    return startSession(request, store, user, await store.getProgress(user.id));
  }

  if (pathname === '/api/auth/account' && request.method === 'DELETE') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    const storedUser = await store.findUserById(user.id);
    if (!body || typeof body.password !== 'string' || !(await verifyPassword(body.password, storedUser.passwordHash))) {
      return errorResponse('Password is incorrect', 401);
    }
    await store.deleteAccount(user.id);
    return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', request.url, 0) });
  }

  if (pathname === '/api/cosmetics/purchase' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.cosmeticId !== 'string') {
      return errorResponse('Invalid cosmetic purchase', 400);
    }
    const cosmetic = COSMETIC_CATALOG.get(body.cosmeticId);
    if (!cosmetic || !cosmetic.available) return errorResponse('This cosmetic is not available.', 400);

    const storedProfile = await store.getProgress(user.id) || emptyProgress(user);
    const currentProfile = sanitizeProgress(storedProfile, user, storedProfile);
    if (!currentProfile) return errorResponse('Saved profile could not be validated.', 500);
    if (currentProfile.ownedCosmetics.includes(body.cosmeticId)) {
      return jsonResponse({ profile: currentProfile, purchased: false, reason: 'already-owned' });
    }
    if (currentProfile.stars < cosmetic.price) {
      return errorResponse(`You need ${cosmetic.price} stars to buy this item.`, 409);
    }

    const purchaseBase = {
      ...currentProfile,
      stars: currentProfile.stars - cosmetic.price,
      ownedCosmetics: [...currentProfile.ownedCosmetics, body.cosmeticId]
    };
    const purchasedProfile = sanitizeProgress(purchaseBase, user, purchaseBase);
    if (!purchasedProfile) return errorResponse('Cosmetic purchase could not be validated.', 500);
    await store.saveProgress(user.id, purchasedProfile);
    return jsonResponse({ profile: purchasedProfile, purchased: true });
  }

  if (pathname === '/api/progress' && request.method === 'GET') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const storedProfile = await store.getProgress(user.id) || emptyProgress(user);
    return jsonResponse({ profile: normalizeLabExploration(storedProfile) });
  }

  if (pathname === '/api/progress' && request.method === 'PUT') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || !body.profile || typeof body.profile !== 'object') {
      return errorResponse('Invalid progress payload', 400);
    }
    const progress = sanitizeProgress(body.profile, user, await store.getProgress(user.id));
    if (!progress) return errorResponse('Invalid progress payload', 400);
    await store.saveProgress(user.id, progress);
    return jsonResponse({ profile: progress });
  }

  if (pathname === '/api/progress/reset' && request.method === 'POST') {
    const user = await getAuthenticatedUser(request, store);
    if (!user) return errorResponse('Not signed in', 401);
    const body = await readJson(request);
    if (body === null) return errorResponse('Request is too large', 413);
    if (!body || typeof body !== 'object' || body.confirmation !== 'RESET PROGRESS') {
      return errorResponse('Type RESET PROGRESS to confirm clearing this learner’s progress.', 400);
    }
    const token = getCookie(request, SESSION_COOKIE);
    if (!(await store.isParentVerified(await hashToken(token), Date.now()))) return errorResponse('Parent verification required', 403);

    const current = await store.getProgress(user.id) || emptyProgress(user);
    const resetBase = {
      ...emptyProgress(user),
      createdAt: current.createdAt,
      lastModule: current.lastModule,
      ownedCosmetics: current.ownedCosmetics,
      equippedCosmetic: current.equippedCosmetic
    };
    const resetInput = {
      ...resetBase,
      avatar: current.avatar,
      theme: current.theme,
      schoolYear: current.schoolYear,
      subjectYears: current.subjectYears,
      soundEnabled: current.soundEnabled,
      speechRate: current.speechRate,
      practiceTiming: current.practiceTiming,
      dyslexiaFriendly: current.dyslexiaFriendly
    };
    const profile = sanitizeProgress(resetInput, user, resetBase);
    if (!profile) return errorResponse('Progress could not be reset safely.', 500);
    await store.saveProgress(user.id, profile);
    return jsonResponse({ profile });
  }

  return errorResponse('Not found', 404);
}

export { hashPassword, verifyPassword };
