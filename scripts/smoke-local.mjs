// Browser smoke test in Local mode: starts Vite and a visible Edge window, then plays one game with
// host + one phone + display tabs over CDP. Logs every step; stops everything if stuck for 60s.
// Usage: node scripts/smoke-local.mjs   (env: SMOKE_STEP_MS=1200 slows/speeds up each step)
import { spawn, execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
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

// --- processes -------------------------------------------------------------------------------
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(VITE_PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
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
log('edge window open');

// --- CDP tab helper --------------------------------------------------------------------------
async function openTab(name, url) {
  const target = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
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
var __room = (code) => JSON.parse(localStorage.getItem('tqbr_room_' + code) ?? 'null');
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
await waitFor(host, `__has('Tạo phòng')`, 'host setup screen');
await sleep(STEP_MS);
await host.evaluate(`__click('Tạo phòng')`);
await waitFor(host, `location.hash.startsWith('#host=')`, 'room created');
const code = (await host.evaluate(`location.hash`)).split('=')[1];
log(`room created: ${code}`);
const readGameState = () => host.evaluate(`__room(${JSON.stringify(code)})?.gameState`);

const phone = await openTab('phone', `${base}/#player=${code}`);
await waitFor(phone, `document.querySelectorAll('input').length > 0`, 'phone join form');
await phone.evaluate(`__set('Tên của bạn', 'An')`);
await sleep(STEP_MS);
await waitFor(phone, `__has('^Tiếp$')`, 'phone "Tiếp" button');
await phone.evaluate(`__click('^Tiếp$')`);
await waitFor(phone, `__has('Đoàn')`, 'phone team list');
await sleep(STEP_MS);
const myTeam = await phone.evaluate(`(() => { const button = __match('Đoàn'); button.click(); return button.textContent.trim(); })()`);
log(`phone joined: ${myTeam}`);
await waitFor(phone, `__text().includes('Rời phòng') || __text().includes('chờ')`, 'phone lobby');

await openTab('display', `${base}/#display=${code}`);
await host.focus();
await waitFor(host, `__text().includes('An')`, 'host sees player An');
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
const acted = new Set();
let seen = '';
let lastCalled = false;
for (let loop = 0; loop < 2000; loop++) {
  await sleep(STEP_MS);
  const gameState = await readGameState();
  const key = `${gameState?.phase} turn ${gameState?.turn?.turnNumber ?? '-'}`;
  if (key !== seen) { seen = key; log(`phase: ${key}`); }
  if (gameState?.phase === 'GAME_OVER') break;

  const phoneText = await phone.evaluate(`__text()`);
  if (await phone.evaluate(`__has('^Vừa$')`)) {
    await phone.focus();
    await phone.evaluate(`__click('^Vừa$')`);
    acted.add('choose'); log('phone: chose Vừa');
    continue;
  }
  if ((await phone.evaluate(`__has('Chốt')`)) || phoneText.includes('Bàn với đoàn')) {
    await phone.focus();
    await phone.evaluate(`[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'B')?.click()`);
    await sleep(300);
    if (await phone.evaluate(`__click('Chốt')`)) { acted.add('answer'); log('phone: answered B'); }
    continue;
  }
  if (await phone.evaluate(`__has('Dẫn lối')`)) {
    await phone.focus();
    await phone.evaluate(`__click('Dẫn lối')`);
    acted.add('roll'); log('phone: rolled');
    continue;
  }
  if (phoneText.includes('Chọn đoàn để đổi chỗ')) {
    await phone.evaluate(`[...document.querySelectorAll('main button')].at(-1)?.click()`);
    acted.add('swap'); log('phone: picked swap target');
    continue;
  }

  // Host covers everything else, standing in for teams without players.
  const phoneTurn = phoneText.includes('Lượt của đoàn mình');
  const order = ['Công bố', 'Lượt kế', 'Áp dụng thẻ', '^Đạt', 'Hoàn thành', 'Mở câu hỏi toàn phòng', 'Mở trả lời', 'Chọn thay: Dễ', 'Nhập thay: B', 'Dẫn lối thay', 'Đổi với'];
  for (const pattern of order) {
    if (phoneTurn && /thay/.test(pattern)) continue;
    if (await host.evaluate(`__has(${JSON.stringify(pattern)})`)) {
      await host.focus();
      await host.evaluate(`__click(${JSON.stringify(pattern)})`);
      log(`host: ${pattern.replace('^', '')}`);
      break;
    }
  }
  // Once the phone has done its three jobs, call the last round so the game ends.
  if (!lastCalled && acted.has('choose') && acted.has('answer') && acted.has('roll') && (await host.evaluate(`__click('Vòng cuối')`))) {
    lastCalled = true;
    log('host: called last round');
  }
}

const gameState = await readGameState();
if (gameState?.phase !== 'GAME_OVER') await fail(`game did not reach GAME_OVER (phase ${gameState?.phase})`);
log(`✓ GAME_OVER reached; phone acted in: ${[...acted].join(', ') || 'nothing'}`);
for (const [name, tab] of Object.entries(tabs)) console.log(`  ${name} errors:`, tab.errors.length ? tab.errors.slice(0, 5) : 'none');
console.log('Window stays open 20s so you can look, then everything closes.');
await sleep(20_000);
cleanup();
process.exit(0);
