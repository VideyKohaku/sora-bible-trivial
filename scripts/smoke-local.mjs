// Browser smoke test in Local mode: starts Vite and a visible Edge window, then plays one game with
// host + display + two phones (a third joins and is kicked) over CDP (3 teams, 36 tiles); the host reloads mid-game. The host steers landings so chance cards,
// challenges, both room event kinds and the final question all get played, and checks pause, skip while
// paused, undo and a double click. Logs every step; stops everything if stuck for 60s.
// Usage: node scripts/smoke-local.mjs [--supabase]   (env: SMOKE_STEP_MS=1200 slows/speeds up each step)
// --supabase: Vite gets the VITE_* values from .env.off and every tab gets its own browser context, like separate devices.
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const VITE_PORT = 5199;
const CDP_PORT = 9333;
const STEP_MS = Number(process.env.SMOKE_STEP_MS ?? 1200);
const STALL_MS = 60_000;
const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const base = `http://localhost:${VITE_PORT}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const t0 = Date.now();

let lastStep = Date.now();
let lastLine = '';
const log = (line) => {
  lastStep = Date.now();
  lastLine = line;
  console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${line}`);
};

const isSupabase = process.argv.includes('--supabase');
// .env.off keeps the keys while the app runs in Local mode, so either file may hold them.
const supabaseEnvFile = existsSync('.env') ? '.env' : '.env.off';
const supabaseEnv = isSupabase
  ? Object.fromEntries(readFileSync(supabaseEnvFile, 'utf8').split(/\r?\n/).map((line) => line.match(/^(VITE_SUPABASE_\w+)=(.+)$/)).filter(Boolean).map((match) => [match[1], match[2].trim()]))
  : { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' };
if (isSupabase && !(supabaseEnv.VITE_SUPABASE_URL && supabaseEnv.VITE_SUPABASE_ANON_KEY)) throw new Error(`${supabaseEnvFile} has no VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY`);

// --- processes -------------------------------------------------------------------------------
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(VITE_PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, ...supabaseEnv },
});
let edge;
const cleanup = () => {
  try { if (edge) execSync(`taskkill /PID ${edge.pid} /T /F`, { stdio: 'ignore' }); } catch {}
  try { vite.kill(); } catch {}
};
const fail = async (why) => {
  console.log(`\n✗ FAILED: ${why}`);
  console.log(`  last step: "${lastLine}" (${((Date.now() - lastStep) / 1000).toFixed(0)}s ago)`);
  for (const [name, tab] of Object.entries(tabs)) {
    const text = await tab.evaluate('document.body.innerText').catch(() => '?');
    console.log(`  ${name} page: ${String(text).slice(0, 300).replace(/\n+/g, ' | ')}`);
    if (tab.errors.length) console.log(`  ${name} errors:`, tab.errors.slice(0, 5));
  }
  cleanup();
  process.exit(1);
};
process.on('SIGINT', () => { cleanup(); process.exit(130); });

const tabs = {};
setInterval(() => {
  if (Date.now() - lastStep > STALL_MS) void fail(`stalled for more than ${STALL_MS / 1000}s`);
}, 5000).unref();

await new Promise((resolve, reject) => {
  vite.stdout.on('data', (chunk) => String(chunk).includes('ready in') && resolve());
  vite.on('exit', (exitCode) => reject(new Error(`vite exited ${exitCode}`)));
});
log(`vite ready on ${base}`);

edge = spawn(EDGE, [
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'smoke-edge-'))}`,
  // Edge auto-translates the Vietnamese UI to English, which breaks every button lookup.
  '--lang=vi', '--disable-features=Translate,msTranslate,msEdgeTranslate',
  '--no-first-run', '--no-default-browser-check', '--window-size=1400,950', 'about:blank',
], { stdio: 'ignore' });
for (let attempt = 0; ; attempt++) {
  try { await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`); break; } catch { if (attempt > 40) await fail('Edge did not open CDP'); await sleep(250); }
}
log(`edge window open (${isSupabase ? 'Supabase' : 'Local'} mode)`);

// --- CDP tab helper --------------------------------------------------------------------------
const browserSocket = new WebSocket((await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json()).webSocketDebuggerUrl);
await new Promise((resolve) => (browserSocket.onopen = resolve));
let browserCallId = 0;
const browserCall = (method, params = {}) => new Promise((resolve) => {
  const requestId = ++browserCallId;
  const onMessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== requestId) return;
    browserSocket.removeEventListener('message', onMessage);
    resolve(message.result);
  };
  browserSocket.addEventListener('message', onMessage);
  browserSocket.send(JSON.stringify({ id: requestId, method, params }));
});

/** Local mode needs every tab in one context (BroadcastChannel + localStorage); Supabase mode gives each its own storage. */
async function createPage(url) {
  const browserContextId = isSupabase ? (await browserCall('Target.createBrowserContext')).browserContextId : undefined;
  const { targetId } = await browserCall('Target.createTarget', { url, ...(browserContextId && { browserContextId }) });
  return `ws://127.0.0.1:${CDP_PORT}/devtools/page/${targetId}`;
}

async function openTab(name, url) {
  const socket = new WebSocket(await createPage(url));
  await new Promise((resolve) => (socket.onopen = resolve));
  let id = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) pending.get(message.id)(message);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((resolve) => { const requestId = ++id; pending.set(requestId, resolve); socket.send(JSON.stringify({ id: requestId, method, params })); });
  await send('Runtime.enable');
  const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: `${HELPERS};${expr}`, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const focus = () => send('Page.bringToFront');
  tabs[name] = { evaluate, errors, focus };
  log(`${name} tab opened: ${url}`);
  return tabs[name];
}

// Defined fresh on each evaluate, so a page reload never loses them.
const HELPERS = `
var __buttons = () => [...document.querySelectorAll('button')].filter((button) => !button.disabled);
var __match = (pattern) => __buttons().find((button) => new RegExp(pattern).test(button.textContent.normalize('NFC').trim()));
var __click = (pattern) => { const button = __match(pattern); if (button) button.click(); return Boolean(button); };
var __has = (pattern) => Boolean(__match(pattern));
var __set = (label, value) => {
  const labelElement = [...document.querySelectorAll('label')].find((element) => element.textContent.includes(label));
  const input = labelElement?.querySelector('input') ?? document.getElementById(labelElement?.htmlFor);
  if (!input) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};
var __text = () => document.body.innerText;
var __state = async (code) => {
  const room = await (await import('/src/transport/index.ts')).transport.getRoom(code);
  return room && { ...room.gameState, stateVersion: room.stateVersion };
};
`;

const waitFor = async (tab, expr, what, ms = 15000) => {
  for (let waited = 0; waited < ms; waited += 250) {
    if (await tab.evaluate(expr)) return;
    await sleep(250);
  }
  await fail(`timed out waiting for ${what}`);
};

// --- lobby -----------------------------------------------------------------------------------
const host = await openTab('host', `${base}/#host`);
// Long wait: on a cold cache Vite optimizes dependencies before the first page loads.
await waitFor(host, `__has('Tạo phòng')`, 'host setup screen', 50_000);
await host.evaluate(`__click('^3$')`);
await host.evaluate(`__click('^36 ô$')`);
await sleep(STEP_MS);
await host.evaluate(`__click('Tạo phòng')`);
await waitFor(host, `location.hash.startsWith('#host=')`, 'room created');
const code = (await host.evaluate(`location.hash`)).split('=')[1];
log(`room created: ${code}`);
const readGameState = () => host.evaluate(`__state(${JSON.stringify(code)})`);

/** Opens a phone tab, joins as `name` into the team at `teamIndex` of the Chọn đoàn list. */
async function joinPhone(name, teamIndex) {
  const tab = await openTab(`phone ${name}`, `${base}/#player=${code}`);
  await waitFor(tab, `document.querySelectorAll('input').length > 0`, `${name}: join form`);
  await tab.evaluate(`__set('Tên của bạn', ${JSON.stringify(name)})`);
  await waitFor(tab, `__has('^Tiếp$')`, `${name}: "Tiếp" button`);
  await tab.evaluate(`__click('^Tiếp$')`);
  await waitFor(tab, `__text().includes('Chọn đoàn')`, `${name}: team list`);
  const team = await tab.evaluate(`(() => { const button = __buttons().filter((candidate) => candidate.textContent.trim() !== 'Quay lại')[${teamIndex}]; button.click(); return button.textContent.trim(); })()`);
  await waitFor(tab, `__text().includes('Rời phòng') || __text().includes('chờ')`, `${name}: lobby`);
  log(`${name} joined ${team}`);
  return { name, tab };
}

const phones = [await joinPhone('An', 0), await joinPhone('Bình', 1)];
const kicked = await joinPhone('Xuyến', 2);
const displayKey = await host.evaluate(`localStorage.getItem('tqbr_display_${code}')`);
if (isSupabase && !displayKey) await fail('host has no display key after creating the room');
await openTab('display', `${base}/#display=${code}${displayKey ? `&k=${displayKey}` : ''}`);
await host.focus();
await waitFor(host, `['An', 'Bình', 'Xuyến'].every((name) => __text().includes(name))`, 'host sees An, Bình, Xuyến');

// Kick Xuyến: the host list drops the player and that phone goes back to the join form.
await host.evaluate(`(() => { const row = [...document.querySelectorAll('li')].find((item) => item.textContent.includes('Xuyến')); row.querySelector('button').click(); })()`);
await waitFor(host, `!__text().includes('Xuyến')`, 'host list without Xuyến');
await waitFor(kicked.tab, `__text().includes('Tên của bạn')`, 'Xuyến back on the join form');
log('✓ kick: Xuyến removed and back on the join form');
await sleep(STEP_MS);

// A click alone proves nothing: confirm the room really left LOBBY.
for (let attempt = 1; ; attempt++) {
  const clicked = await host.evaluate(`__click('Bắt đầu')`);
  await sleep(1500);
  const gameState = await readGameState();
  if (gameState && gameState.phase !== 'LOBBY') { log(`game started (phase ${gameState.phase})`); break; }
  log(`start attempt ${attempt}: button ${clicked ? 'clicked' : 'NOT found'}, phase still ${gameState?.phase}`);
  if (attempt >= 3) await fail('game did not leave LOBBY after clicking "Bắt đầu"');
}

// --- play ------------------------------------------------------------------------------------
// Vite serves the TS sources, so the page can build the same board the engine uses.
const boardTypes = await host.evaluate(`(async () => {
  const { buildBoard } = await import('/src/game/engine/board.ts');
  const { CHRISTMAS_PACK } = await import('/src/game/content/packs/christmas.ts');
  return buildBoard(CHRISTMAS_PACK, (await __state(${JSON.stringify(code)})).settings.boardLength).map((tile) => tile.type);
})()`);
if (!Array.isArray(boardTypes)) await fail('could not load the board in the host tab');
log(`board: ${boardTypes.length} tiles`);

const MUST_COVER = ['chance card', 'challenge', 'room activity', 'room quiz', 'final question', 'pause + resume', 'skip question while paused', 'undo', 'double-click Lượt kế', 'host reload', 'An acted', 'Bình acted'];
const MAX_TURNS = 60;
const covered = new Set();
const cover = (name) => { if (!covered.has(name)) { covered.add(name); log(`✓ covered: ${name}`); } };
const hostRefusals = new Set();

const clickHost = async (pattern) => {
  await host.focus();
  return host.evaluate(`__click(${JSON.stringify(pattern)})`);
};
const waitState = (predicate, what) => waitFor(host, `__state(${JSON.stringify(code)}).then(${predicate})`, what);

/** The tile type the active team should land on next, so every branch gets played. */
const nextSteerType = () => {
  if (!covered.has('room activity') || !covered.has('room quiz')) return 'room';
  if (!covered.has('challenge')) return 'challenge';
  if (!covered.has('chance card')) return 'chance';
  if (!covered.has('final question')) return 'gate';
  return null;
};

/** During MOVE: pause, walk the active team to the nearest tile of `type` with the host's ±1 ô buttons, resume. */
async function steer(gameState, type) {
  const teamIndex = gameState.activeTeamIndex;
  const from = gameState.teams[teamIndex].position;
  const target = boardTypes
    .map((tileType, index) => (tileType === type ? index : -1))
    .filter((index) => index >= 0)
    .sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0];
  if (target == null || target === from) return;
  await clickHost('^Tạm dừng$');
  await waitState('(state) => state.paused', 'game paused for steering');
  if ((await readGameState()).phase !== 'MOVE') { await clickHost('^Tiếp tục$'); return; }
  cover('pause + resume');
  const label = target > from ? '+1 ô' : '−1 ô';
  for (let position = from; position !== target; position += Math.sign(target - from)) {
    await host.evaluate(`[...document.querySelectorAll('button')].filter((button) => button.textContent.trim() === ${JSON.stringify(label)})[${teamIndex}].click()`);
    await waitState(`(state) => state.teams[${teamIndex}].position === ${position + Math.sign(target - from)}`, `team moved to ${position + Math.sign(target - from)}`);
    await sleep(150);
  }
  await clickHost('^Tiếp tục$');
  await waitState('(state) => !state.paused', 'game resumed after steering');
  log(`host: steered team ${teamIndex + 1} from tile ${from} to ${target} (${type})`);
}

/** In READ: pause, swap the question, check the new reading time waits for the resume. */
async function skipWhilePaused(gameState) {
  const questionId = gameState.turn.question.id;
  await clickHost('^Tạm dừng$');
  await waitState('(state) => state.paused', 'game paused in READ');
  if (!(await clickHost('Đổi câu'))) { await clickHost('^Tiếp tục$'); return; }
  await waitState(`(state) => state.turn.question.id !== ${JSON.stringify(questionId)}`, 'question swapped while paused');
  const skipped = await readGameState();
  if (skipped.phaseDeadline !== null || !(skipped.pausedRemainingMs > 0)) await fail(`skip while paused left the clock running (deadline ${skipped.phaseDeadline}, remaining ${skipped.pausedRemainingMs})`);
  await clickHost('^Tiếp tục$');
  await waitState('(state) => !state.paused && state.phaseDeadline != null', 'timer back after resume');
  cover('skip question while paused');
}

/** Right after Công bố: undo must bring the question back unrevealed. */
async function undoReveal() {
  await waitState('(state) => state.turn?.correctAnswerIndex != null', 'answer revealed');
  await clickHost('Hoàn tác');
  await waitState(`(state) => state.phase === 'REVEAL' && state.turn.correctAnswerIndex == null`, 'reveal undone');
  cover('undo');
}

/** Two clicks on one Lượt kế button must advance exactly one turn, with no refusal shown. */
async function doubleClickNextTurn(gameState) {
  const before = gameState.turn.turnNumber;
  await host.focus();
  await host.evaluate(`(() => { const button = __match('Lượt kế'); button.click(); button.click(); })()`);
  await sleep(1500);
  const after = (await readGameState()).turn?.turnNumber;
  if (after !== before + 1) await fail(`double-click Lượt kế went from turn ${before} to ${after}`);
  if ((await host.evaluate(`__text()`)).includes('Không thực hiện được')) await fail('double-click Lượt kế showed a refusal');
  cover('double-click Lượt kế');
}

/** Mid-game reload: the host must come back on the control screen, same turn, and keep running the game. */
async function reloadHost(gameState) {
  const turnBefore = gameState.turn.turnNumber;
  await host.evaluate('location.reload()');
  await sleep(1000);
  await waitFor(host, `__text().includes('Trọng tài')`, 'host control screen after reload', 30_000);
  const after = await readGameState();
  if (after.turn?.turnNumber !== turnBefore) await fail(`host reload moved the game from turn ${turnBefore} to ${after.turn?.turnNumber}`);
  log(`host reloaded in ${gameState.phase}, back on turn ${turnBefore} (${after.phase})`);
  cover('host reload');
}

/** One action by this phone if it has one to do; true when it acted. */
async function phoneStep({ name, tab }) {
  const text = await tab.evaluate(`__text()`);
  const done = (job, line) => { acted.add(`${name} ${job}`); log(`${name}: ${line}`); cover(`${name} acted`); return true; };
  if (await tab.evaluate(`__has('^Vừa$')`)) {
    await tab.focus();
    await tab.evaluate(`__click('^Vừa$')`);
    return done('choose', 'chose Vừa');
  }
  if ((await tab.evaluate(`__has('Chốt')`)) || text.includes('Bàn với đoàn')) {
    await tab.focus();
    await tab.evaluate(`[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'B')?.click()`);
    await sleep(300);
    // The other phone's turn shows "Bàn với đoàn" without a Chốt button: not an action, let the loop go on.
    return (await tab.evaluate(`__click('Chốt')`)) ? done('answer', 'answered B') : false;
  }
  if (await tab.evaluate(`__has('Dẫn lối')`)) {
    await tab.focus();
    await tab.evaluate(`__click('Dẫn lối')`);
    return done('roll', 'rolled');
  }
  if (text.includes('Chọn đoàn để đổi chỗ')) {
    await tab.evaluate(`[...document.querySelectorAll('main button')].at(-1)?.click()`);
    return done('swap', 'picked swap target');
  }
  return false;
}

const acted = new Set();
let seen = '';
let lastCalled = false;
let steeredTurn = 0;
let revealClicks = 0;
for (let loop = 0; loop < 3000; loop++) {
  await sleep(STEP_MS);
  const gameState = await readGameState();
  const turn = gameState?.turn;
  const key = `${gameState?.phase} turn ${turn?.turnNumber ?? '-'}${turn?.isRoomQuiz ? ' (room quiz)' : ''}${turn?.isFinal ? ' (final)' : ''}${turn?.isBonus ? ' (bonus)' : ''}`;
  if (key !== seen) { seen = key; log(`phase: ${key}`); }
  if (gameState?.phase === 'GAME_OVER') break;

  if (gameState?.phase === 'CHANCE_CARD') cover('chance card');
  if (turn?.awaitingSwapTarget) cover('swap target (bonus)');
  if (turn?.isBonus) cover('bonus question (bonus)');
  if (gameState?.phase === 'CHALLENGE') cover('challenge');
  if (turn?.isFinal) cover('final question');
  if (turn?.isRoomQuiz && turn.correctAnswerIndex != null && turn.roomEventAnswers.length > 0) cover('room quiz');

  const hostText = await host.evaluate(`__text()`);
  const refusal = hostText.match(/Không thực hiện được[^\n]*/)?.[0];
  if (refusal && !hostRefusals.has(refusal)) { hostRefusals.add(refusal); log(`host showed: ${refusal}`); }

  const steerType = nextSteerType();
  if (gameState?.phase === 'MOVE' && steerType && steeredTurn !== turn.turnNumber) {
    steeredTurn = turn.turnNumber;
    await steer(gameState, steerType);
    continue;
  }
  if (gameState?.phase === 'READ' && turn?.question && !turn.isRoomQuiz && !covered.has('skip question while paused')) {
    await skipWhilePaused(gameState);
    continue;
  }
  if (gameState?.phase === 'REVEAL' && turn?.correctAnswerIndex != null && !turn.isRoomQuiz && !covered.has('double-click Lượt kế') && (await host.evaluate(`__has('Lượt kế')`))) {
    await doubleClickNextTurn(gameState);
    continue;
  }

  if (!covered.has('host reload') && (turn?.turnNumber ?? 0) >= 3 && ['CHOOSE_DIFFICULTY', 'RESOLVE_TILE'].includes(gameState.phase)) {
    await reloadHost(gameState);
    continue;
  }

  let phoneActed = false;
  for (const phone of phones) if ((phoneActed = await phoneStep(phone))) break;
  if (phoneActed) continue;

  // Host covers everything else, standing in for the team without players.
  const phoneTexts = await Promise.all(phones.map(({ tab }) => tab.evaluate(`__text()`)));
  const phoneTurn = phoneTexts.some((text) => text.includes('Lượt của đoàn mình'));
  const order = ['Công bố', 'Lượt kế', 'Áp dụng thẻ', '^Đạt', 'Hoàn thành', 'Mở câu hỏi toàn phòng', 'Mở trả lời', 'Chọn thay: Dễ', 'Nhập thay: B', 'Dẫn lối thay', 'Đổi với'];
  for (const pattern of order) {
    if (phoneTurn && /thay/.test(pattern)) continue;
    if (await host.evaluate(`__has(${JSON.stringify(pattern)})`)) {
      await clickHost(pattern);
      log(`host: ${pattern.replace('^', '')}`);
      if (pattern === 'Hoàn thành') cover('room activity');
      if (pattern === 'Công bố' && !turn?.isRoomQuiz && revealClicks++ === 0) await undoReveal();
      break;
    }
  }
  // Every branch seen, or out of turns: call the last round so the game ends.
  const everyPhoneDidEveryJob = phones.every(({ name }) => ['choose', 'answer', 'roll'].every((job) => acted.has(`${name} ${job}`)));
  const isDone = MUST_COVER.every((name) => covered.has(name)) && everyPhoneDidEveryJob;
  if (!lastCalled && (isDone || (turn?.turnNumber ?? 0) >= MAX_TURNS) && (await host.evaluate(`__click('Vòng cuối')`))) {
    lastCalled = true;
    log(`host: called last round${isDone ? '' : ` (turn cap ${MAX_TURNS} hit)`}`);
  }
}

const gameState = await readGameState();
if (gameState?.phase !== 'GAME_OVER') await fail(`game did not reach GAME_OVER (phase ${gameState?.phase})`);
await waitFor(tabs.display, `/về đến|Kết thúc/.test(__text())`, 'display showing the game result');
log('✓ display shows the game result');
const missing = MUST_COVER.filter((name) => !covered.has(name));
log(`✓ GAME_OVER reached; phones acted: ${[...acted].join(', ') || 'nothing'}`);
console.log(`  covered: ${[...covered].join(', ')}`);
console.log(`  NOT covered: ${missing.join(', ') || 'none'}`);
console.log(`  host refusals shown: ${[...hostRefusals].join(' | ') || 'none'}`);
for (const [name, tab] of Object.entries(tabs)) console.log(`  ${name} errors:`, tab.errors.length ? tab.errors.slice(0, 5) : 'none');
console.log('Window stays open 20s so you can look, then everything closes.');
await sleep(20_000);
cleanup();
process.exit(missing.length ? 1 : 0);
