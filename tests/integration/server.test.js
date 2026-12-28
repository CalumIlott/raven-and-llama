const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const projectRoot = path.resolve(__dirname, '..', '..');
let temporaryRoot;
let dataDirectory;
let serverProcess;
let baseUrl;

async function findAvailablePort() {
  const probe = http.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

async function waitForServer() {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Server exited early with code ${serverProcess.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Server did not become ready within 10 seconds');
}

test.before(async () => {
  temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'raven-llama-test-'));
  dataDirectory = path.join(temporaryRoot, 'data');
  fs.copyFileSync(path.join(projectRoot, 'server.js'), path.join(temporaryRoot, 'server.js'));
  fs.cpSync(path.join(projectRoot, 'lib'), path.join(temporaryRoot, 'lib'), { recursive: true });
  fs.cpSync(path.join(projectRoot, 'public'), path.join(temporaryRoot, 'public'), { recursive: true });
  // The isolated server fixture needs the production parser and its runtime dependencies.
  for (const name of ['htmlparser2', 'domelementtype', 'domhandler', 'domutils', 'dom-serializer', 'entities']) {
    fs.cpSync(path.join(projectRoot, 'node_modules', name), path.join(temporaryRoot, 'node_modules', name), { recursive: true });
  }

  const port = await findAvailablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  const serverEnv = { ...process.env, PORT: String(port) };
  delete serverEnv.DATA_DIR;
  serverProcess = spawn(process.execPath, [path.join(temporaryRoot, 'server.js')], {
    cwd: temporaryRoot,
    env: serverEnv,
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let serverErrors = '';
  serverProcess.stderr.setEncoding('utf8');
  serverProcess.stderr.on('data', chunk => { serverErrors += chunk; });
  serverProcess.on('error', error => { serverErrors += error.message; });
  try {
    await waitForServer();
  } catch (error) {
    error.message += `\n${serverErrors}`;
    throw error;
  }
});

test.after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
    await new Promise(resolve => serverProcess.once('exit', resolve));
  }
  if (temporaryRoot) fs.rmSync(temporaryRoot, { recursive: true, force: true });
});

test('accounts persist securely and progress stays private to the authenticated user', async () => {
  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.match(home.headers.get('content-security-policy'), /script-src 'self'/);
  assert.doesNotMatch(home.headers.get('content-security-policy'), /script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(home.headers.get('content-security-policy'), /style-src[^;]*unsafe-inline/);
  assert.match(await home.text(), /Raven &amp; Llama Learning/);

  const ocrWorker = await fetch(`${baseUrl}/js/vendor/ocr/worker.min.js`);
  assert.equal(ocrWorker.status, 200);
  assert.match(ocrWorker.headers.get('content-security-policy'), /'wasm-unsafe-eval'/);
  const relaxedOcrCore = await fetch(`${baseUrl}/js/vendor/ocr/tesseract-core-relaxedsimd-lstm.wasm.js`);
  assert.equal(relaxedOcrCore.status, 200);
  assert.match(relaxedOcrCore.headers.get('content-type'), /javascript/);
  await relaxedOcrCore.body.cancel();
  assert.doesNotMatch(home.headers.get('content-security-policy'), /'wasm-unsafe-eval'/);
  const favicon = await fetch(`${baseUrl}/assets/raven-llama-logo.svg`);
  assert.equal(favicon.status, 200);
  assert.match(favicon.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(favicon.headers.get('cache-control'), /max-age=0, must-revalidate/);

  const appScript = await fetch(`${baseUrl}/js/shared/app.js`);
  assert.equal(appScript.status, 200);
  assert.match(appScript.headers.get('cache-control'), /no-store/);

  assert.equal((await fetch(`${baseUrl}/api/auth/session`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/progress`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/profiles`)).status, 404);

  const postJson = (url, body, cookie) => fetch(`${baseUrl}${url}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: baseUrl,
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: JSON.stringify(body)
  });
  const register = async username => {
    const response = await postJson('/api/auth/register', { username, password: 'a secure password 123' });
    return { response, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';', 1)[0] };
  };

  const first = await register('Avery_1');
  assert.equal(first.response.status, 201);
  assert.equal(first.body.user.username, 'avery_1');
  assert.equal(first.body.profile.stars, 0);
  assert.match(first.response.headers.get('set-cookie'), /HttpOnly/);
  assert.match(first.response.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal(JSON.stringify(first.body).includes('passwordHash'), false);

  const duplicate = await postJson('/api/auth/register', { username: 'AVERY_1', password: 'a secure password 123' });
  assert.equal(duplicate.status, 409);
  assert.equal(fs.existsSync(path.join(dataDirectory, 'accounts.sqlite')), true);
  assert.equal(fs.existsSync(path.join(temporaryRoot, 'public', 'data')), false);
  assert.equal((await fetch(`${baseUrl}/data/accounts.sqlite`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/data/accounts.json`)).status, 404);

  const dailyChallengeDayKey = new Date().toISOString().slice(0, 10);
  const privateProgress = {
    ...first.body.profile,
    stars: 17,
    passedBelts: ['white'],
    earnedBadges: ['activity-explorer', 'unknown-badge'],
    skillsProgress: { green_order: { bestScore: 10, timesTrained: 1 } },
    avatar: 'llama',
    theme: 'dark',
    soundEnabled: false,
    speechRate: 1.15,
    practiceTiming: 'relaxed',
    dyslexiaFriendly: true,
    schoolYear: 6,
    subjectYears: { maths: 3, science: 2 },
    spellingLists: [{ id: 'week-one', name: 'Week One', words: ['quokka', 'mother-in-law'] }],
    activeSpellingListId: 'week-one',
    questProgress: {
      'stellar-expedition': { completedStepIds: ['solar-system-order'] }
    },
    dailyChallenges: {
      days: {
        [dailyChallengeDayKey]: {
          activityIds: ['maths-number-builder', 'science-solar-system-order'],
          completedActivityIds: ['maths-number-builder'],
          bonusAwarded: false
        }
      }
    },
    activityProgress: {
      'maths-number-builder': {
        title: 'Number Builder',
        subject: 'Maths',
        skillId: 'green_order',
        kind: 'quiz',
        scoreUnit: 'questions',
        bestScore: 4,
        bestTotal: 5,
        correct: 4,
        total: 5,
        correctAnswers: 4,
        totalAnswers: 5,
        timesPlayed: 1
      }
    },
    activityHistory: [{
      date: dailyChallengeDayKey,
      activityId: 'maths-number-builder',
      title: 'Number Builder',
      subject: 'Maths',
      skillId: 'green_order',
      kind: 'quiz',
      score: 4,
      total: 5,
      correctAnswers: 4,
      totalAnswers: 5
    }]
  };
  const update = await fetch(`${baseUrl}/api/progress`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl, Cookie: first.cookie },
    body: JSON.stringify({ profile: privateProgress })
  });
  assert.equal(update.status, 200);

  const second = await register('Riley_2');
  assert.equal(second.response.status, 201);
  const firstRead = await fetch(`${baseUrl}/api/progress`, { headers: { Cookie: first.cookie } });
  const secondRead = await fetch(`${baseUrl}/api/progress`, { headers: { Cookie: second.cookie } });
  const firstProfile = (await firstRead.json()).profile;
  const secondProfile = (await secondRead.json()).profile;
  assert.equal(firstProfile.stars, 17);
  assert.equal(firstProfile.schoolYear, 6);
  assert.deepEqual(firstProfile.subjectYears, { maths: 3, science: 2 });
  assert.equal(firstProfile.soundEnabled, false);
  assert.equal(firstProfile.speechRate, 1.15);
  assert.equal(firstProfile.dyslexiaFriendly, true);
  assert.deepEqual(firstProfile.spellingLists, [
    { id: 'week-one', name: 'Week One', words: ['quokka', 'mother-in-law'] }
  ]);
  assert.equal(firstProfile.activeSpellingListId, 'week-one');
  assert.equal(firstProfile.activityProgress['maths-number-builder'].skillId, 'green_order');
  assert.equal(firstProfile.activityProgress['maths-number-builder'].correctAnswers, 4);
  assert.equal(firstProfile.activityProgress['maths-number-builder'].totalAnswers, 5);
  assert.deepEqual(firstProfile.activityHistory, [{
    date: dailyChallengeDayKey,
    activityId: 'maths-number-builder',
    title: 'Number Builder',
    subject: 'Maths',
    skillId: 'green_order',
    kind: 'quiz',
    score: 4,
    total: 5,
    correctAnswers: 4,
    totalAnswers: 5
  }]);
  assert.deepEqual(firstProfile.questProgress, {
    'stellar-expedition': { completedStepIds: ['solar-system-order'] }
  });
  assert.deepEqual(firstProfile.earnedBadges, ['first-steps', 'skill-master', 'curriculum-graduate']);
  assert.equal(firstProfile.dailyChallenges.days[dailyChallengeDayKey].completedActivityIds[0], 'maths-number-builder');
  assert.equal(secondProfile.stars, 0);
  assert.deepEqual(secondProfile.spellingLists, []);
  assert.deepEqual(secondProfile.activityProgress, {});
  assert.deepEqual(secondProfile.activityHistory, []);
  assert.deepEqual(secondProfile.questProgress, {});
  assert.deepEqual(secondProfile.earnedBadges, []);
  assert.deepEqual(secondProfile.dailyChallenges, { days: {} });

  const cosmeticPurchase = await fetch(`${baseUrl}/api/cosmetics/purchase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl, Cookie: first.cookie },
    body: JSON.stringify({ cosmeticId: 'sunrise-frame' })
  });
  assert.equal(cosmeticPurchase.status, 200);
  const cosmeticResult = await cosmeticPurchase.json();
  assert.equal(cosmeticResult.profile.stars, 12);
  assert.deepEqual(cosmeticResult.profile.ownedCosmetics, ['sunrise-frame']);
  const cosmeticRestore = await fetch(`${baseUrl}/api/progress`, { headers: { Cookie: first.cookie } });
  const restoredCosmetics = (await cosmeticRestore.json()).profile;
  assert.equal(restoredCosmetics.stars, 12);
  assert.deepEqual(restoredCosmetics.ownedCosmetics, ['sunrise-frame']);
  assert.deepEqual(restoredCosmetics.questProgress, {
    'stellar-expedition': { completedStepIds: ['solar-system-order'] }
  });

  assert.equal((await postJson('/api/progress/reset', { confirmation: 'RESET PROGRESS' })).status, 401);
  const resetUnconfirmed = await postJson('/api/progress/reset', { confirmation: 'reset progress' }, first.cookie);
  assert.equal(resetUnconfirmed.status, 400);
  const invalidPin = await postJson('/api/auth/parent-pin', { password: 'a secure password 123', pin: '1x34' }, first.cookie);
  assert.equal(invalidPin.status, 400);
  const setPin = await postJson('/api/auth/parent-pin', { password: 'a secure password 123', pin: '0456' }, first.cookie);
  assert.equal(setPin.status, 200);
  assert.equal(JSON.stringify(await setPin.json()).includes('0456'), false);
  const storedUser = (await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: first.cookie } })).json();
  assert.equal((await storedUser).user.parentPinEnabled, true);
  const badParentPin = await postJson('/api/auth/parent-verify', { pin: '9999' }, first.cookie);
  assert.equal(badParentPin.status, 401);
  const validParentPin = await postJson('/api/auth/parent-verify', { pin: '0456' }, first.cookie);
  assert.equal(validParentPin.status, 200);
  const resetResponse = await postJson('/api/progress/reset', { confirmation: 'RESET PROGRESS' }, first.cookie);
  assert.equal(resetResponse.status, 200);
  const resetProfile = (await resetResponse.json()).profile;
  assert.equal(resetProfile.stars, 0);
  assert.deepEqual(resetProfile.skillsProgress, {});
  assert.deepEqual(resetProfile.activityProgress, {});
  assert.deepEqual(resetProfile.activityHistory, []);
  assert.deepEqual(resetProfile.spellingLists, []);
  assert.equal(resetProfile.avatar, 'llama');
  assert.equal(resetProfile.theme, 'dark');
  assert.equal(resetProfile.schoolYear, 6);
  assert.deepEqual(resetProfile.subjectYears, { maths: 3, science: 2 });
  assert.equal(resetProfile.soundEnabled, false);
  assert.equal(resetProfile.speechRate, 1.15);
  assert.equal(resetProfile.practiceTiming, 'relaxed');
  assert.equal(resetProfile.dyslexiaFriendly, true);

  for (let attempt = 0; attempt < 3; attempt++) {
    const parentAttempt = await postJson('/api/auth/parent-verify', { pin: '9999' }, first.cookie);
    assert.equal(parentAttempt.status, 401);
  }
  const blockedParentAttempt = await postJson('/api/auth/parent-verify', { pin: '9999' }, first.cookie);
  assert.equal(blockedParentAttempt.status, 429);
  const otherAccountParentVerify = await postJson('/api/auth/parent-verify', { password: 'a secure password 123' }, second.cookie);
  assert.equal(otherAccountParentVerify.status, 200);
  assert.deepEqual(resetProfile.ownedCosmetics, ['sunrise-frame']);
  const otherAfterReset = await fetch(`${baseUrl}/api/progress`, { headers: { Cookie: second.cookie } });
  assert.equal((await otherAfterReset.json()).profile.stars, 0);
  assert.equal((await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: first.cookie } })).status, 200);

  const wrongLogin = await postJson('/api/auth/login', { username: 'avery_1', password: 'wrong password' });
  assert.equal(wrongLogin.status, 401);
  const login = await postJson('/api/auth/login', { username: 'AVERY_1', password: 'a secure password 123' });
  assert.equal(login.status, 200);

  const logout = await postJson('/api/auth/logout', {}, first.cookie);
  assert.equal(logout.status, 200);
  assert.equal((await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: first.cookie } })).status, 401);

  const crossOrigin = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://attacker.example' },
    body: JSON.stringify({ username: 'origin_test', password: 'origin test password 12' })
  });
  assert.equal(crossOrigin.status, 403);

  let limitedLogin;
  for (let attempt = 0; attempt < 61; attempt++) {
    limitedLogin = await postJson('/api/auth/login', {
      username: `rate_limit_${attempt}`,
      password: 'incorrect password'
    });
    if (limitedLogin.status === 429) break;
  }
  assert.equal(limitedLogin.status, 429);
  assert.equal(limitedLogin.headers.get('retry-after'), '60');
});
