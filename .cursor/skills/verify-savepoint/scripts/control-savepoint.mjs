#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import { createConnection, createServer } from 'node:net';
import { createWriteStream } from 'node:fs';
import {
  appendFile,
  mkdir,
  open,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const defaultTimeout = 15000;
const launchTimeout = 180000;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function verifyDir() {
  const dir = process.env.SAVEPOINT_VERIFY_DIR || '/tmp/savepoint-verify';
  if (!isAbsolute(dir)) fail('SAVEPOINT_VERIFY_DIR must be an absolute path.');
  const scratch = resolve(dir);
  const root = resolve(repoRoot);
  if (scratch === '/' || scratch === root || scratch.startsWith(root + '/')) {
    fail('SAVEPOINT_VERIFY_DIR must stay outside the repository.');
  }
  return scratch;
}

function statePath() {
  return join(verifyDir(), 'state.json');
}

async function readState() {
  try {
    return JSON.parse(await readFile(statePath(), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

async function writeState(state) {
  const path = statePath();
  const temporary = path + '.tmp';
  await mkdir(verifyDir(), { recursive: true });
  await writeFile(temporary, JSON.stringify(state, null, 2));
  await rename(temporary, path);
}

function alive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function ancestry(pid) {
  const chain = [];
  const seen = new Set();
  while (pid > 1 && !seen.has(pid)) {
    chain.push(pid);
    seen.add(pid);
    let text = '';
    try {
      text = execFileSync('ps', ['-o', 'ppid=', '-p', String(pid)], { encoding: 'utf8' });
    } catch {
      break;
    }
    pid = Number(text.trim());
  }
  return chain;
}

function listenerPids(port) {
  try {
    const output = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
      encoding: 'utf8',
    });
    return [...new Set(output.split(/\s+/).map(Number).filter(Boolean))];
  } catch (error) {
    if (error.status === 1) return [];
    fail(`lsof failed while checking port ${port}. ${error.message}`);
  }
}

function requestedPort(flags) {
  const port = Number(process.env.SAVEPOINT_PORT || flags.port || 4188);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail('SAVEPOINT_PORT must be an integer from 1 to 65535.');
  }
  return port;
}

async function clip(file, fromStart) {
  const text = await readFile(file, 'utf8').catch(() => '');
  const lines = text.trim().split('\n').filter(Boolean);
  const picked = fromStart ? lines.slice(0, 25) : lines.slice(-25);
  return picked.join('\n');
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function serverHealth(state) {
  if (!state?.serverPid || !state.url || !state.port) return 'No verification server is recorded. Run launch.';
  if (!alive(state.serverPid)) return `Recorded server pid ${state.serverPid} is not running.`;
  const listeners = listenerPids(state.port);
  if (!listeners.length) return `Nothing is listening on ${state.url}`;
  const owned = listeners.some((pid) => ancestry(pid).includes(state.serverPid));
  if (!owned) {
    return `Port ${state.port} is served by pid ${listeners.join(', ')}, not recorded server ${state.serverPid}.`;
  }
  let response;
  try {
    response = await fetch(state.url);
  } catch (error) {
    return `Could not open ${state.url}. ${error.message}`;
  }
  const body = await response.text();
  const title = /<title>([^<]*)<\/title>/.exec(body)?.[1] ?? '';
  if (response.status !== 200 || !title.startsWith('Savepoint') || !body.includes('aria-label="Collections"')) {
    return `Entrance did not load from ${state.url} (status ${response.status}).`;
  }
  const log = await readFile(state.log, 'utf8').catch(() => '');
  const ready = `Savepoint is ready at ${state.url}`;
  if (!log.includes(ready)) return `The server log is missing "${ready}".`;
  return { listeners, title };
}

async function launch(flags) {
  const port = requestedPort(flags);
  const dir = verifyDir();
  await mkdir(dir, { recursive: true });
  const existing = await readState();
  const url = `http://127.0.0.1:${port}/`;
  if (existing?.serverPid && alive(existing.serverPid)) {
    const health = await serverHealth(existing);
    if (existing.port === port && typeof health !== 'string') {
      console.log(`ready ${existing.url}`);
      console.log(`pid ${existing.serverPid}`);
      console.log(`log ${existing.log}`);
      return;
    }
    fail(
      `A verification server is already running at ${existing.url}. Run cleanup before starting port ${port}.`,
    );
  }
  const listeners = listenerPids(port);
  if (listeners.length) {
    fail(
      `Port ${port} is already in use by pid ${listeners.join(', ')}. This run did not start it. Set SAVEPOINT_PORT to a free port.`,
    );
  }
  const log = join(dir, 'server.log');
  const handle = await open(log, 'w');
  const child = spawn('npm', ['run', 'dev'], {
    cwd: repoRoot,
    env: { ...process.env, PORT: String(port) },
    detached: true,
    stdio: ['ignore', handle.fd, handle.fd],
  });
  child.unref();
  await handle.close();
  const state = {
    ...(existing || {}),
    port,
    url,
    serverPid: child.pid,
    log,
  };
  await writeState(state);
  const ready = `Savepoint is ready at ${url}`;
  const deadline = Date.now() + launchTimeout;
  while (Date.now() < deadline) {
    if (!alive(child.pid)) {
      fail(`npm run dev exited before Savepoint was ready.\n${await clip(log, false)}`);
    }
    const text = await readFile(log, 'utf8').catch(() => '');
    if (text.includes(ready)) {
      const health = await serverHealth(state);
      if (typeof health === 'string') fail(health);
      console.log(`ready ${url}`);
      console.log(`pid ${child.pid}`);
      console.log(`log ${log}`);
      return;
    }
    await sleep(250);
  }
  fail(`Timed out after ${launchTimeout / 1000}s waiting for "${ready}".\n${await clip(log, false)}`);
}

async function doctor() {
  const state = await readState();
  const health = await serverHealth(state);
  if (typeof health === 'string') fail(health);
  const browserUp = state.socket ? await ping(state.socket) : false;
  console.log('ok');
  console.log(`url ${state.url}`);
  console.log(`pid ${state.serverPid}`);
  console.log(`listener ${health.listeners.join(',')}`);
  console.log(`title ${health.title}`);
  console.log(`browser ${browserUp ? 'up' : 'down'}`);
}

function killGroup(pid, signal) {
  try {
    process.kill(-pid, signal);
  } catch {
  try {
    process.kill(pid, signal);
  } catch {
    return;
  }
  }
}

async function waitDead(pid, timeout) {
  const deadline = Date.now() + timeout;
  while (alive(pid) && Date.now() < deadline) await sleep(100);
}

async function stopBrowser(state) {
  if (!state?.socket || !(await ping(state.socket))) {
    if (state?.browserPid && alive(state.browserPid)) {
      killGroup(state.browserPid, 'SIGTERM');
      await waitDead(state.browserPid, 4000);
      if (alive(state.browserPid)) killGroup(state.browserPid, 'SIGKILL');
    }
    return '';
  }
  try {
    const message = await request(state.socket, { cmd: 'stop' }, 30000);
    return message.result || '';
  } catch {
    if (state.browserPid && alive(state.browserPid)) {
      killGroup(state.browserPid, 'SIGTERM');
      await waitDead(state.browserPid, 4000);
    }
    return '';
  }
}

async function cleanup() {
  const state = await readState();
  if (state) {
    const videos = await stopBrowser(state);
    if (videos) console.log(videos);
    if (state.serverPid && alive(state.serverPid)) {
      killGroup(state.serverPid, 'SIGTERM');
      await waitDead(state.serverPid, 5000);
      if (alive(state.serverPid)) killGroup(state.serverPid, 'SIGKILL');
    }
  }
  await rm(verifyDir(), { recursive: true, force: true });
  console.log('clean');
}

function request(socketPath, payload, timeout) {
  return new Promise((resolvePromise, reject) => {
    const socket = createConnection(socketPath);
    let buffer = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('The browser command timed out.'));
    }, timeout);
    socket.on('data', (chunk) => {
      buffer += chunk;
      const end = buffer.indexOf('\n');
      if (end < 0) return;
      clearTimeout(timer);
      socket.end();
      try {
        const message = JSON.parse(buffer.slice(0, end));
        if (!message.ok) reject(new Error(message.error || 'The browser command failed.'));
        else resolvePromise(message);
      } catch (error) {
        reject(error);
      }
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    socket.write(JSON.stringify(payload) + '\n');
  });
}

async function ping(socketPath) {
  try {
    await request(socketPath, { cmd: 'ping' }, 2000);
    return true;
  } catch {
    return false;
  }
}

async function requireServer() {
  const state = await readState();
  const health = await serverHealth(state);
  if (typeof health === 'string') fail(health);
  return state;
}

async function browserStart(flags) {
  const state = await requireServer();
  const wantMotion = flags.motion ? 'full' : 'reduce';
  const videoDir = flags.video && flags.video !== true ? resolve(String(flags.video)) : '';
  if (flags.video === true) fail('browser start --video needs a directory.');
  if (state.socket && (await ping(state.socket))) {
    if (state.motion && state.motion !== wantMotion) {
      fail('The browser is already running with a different motion setting. Run browser stop first.');
    }
    if (Boolean(videoDir) !== Boolean(state.videoDir)) {
      fail('The browser is already running with a different video setting. Run browser stop first.');
    }
    console.log(`browser ${state.socket}`);
    return;
  }
  if (state.browserPid && alive(state.browserPid)) {
    killGroup(state.browserPid, 'SIGTERM');
    await waitDead(state.browserPid, 4000);
  }
  const socketPath = join(verifyDir(), 'browser.sock');
  await rm(socketPath, { force: true });
  if (videoDir) await mkdir(videoDir, { recursive: true });
  const child = spawn(process.execPath, [scriptPath, 'daemon'], {
    cwd: repoRoot,
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      SAVEPOINT_VERIFY_DIR: verifyDir(),
      SAVEPOINT_VERIFY_MOTION: wantMotion,
      SAVEPOINT_VERIFY_VIDEO: videoDir,
    },
  });
  child.unref();
  state.browserPid = child.pid;
  state.socket = socketPath;
  state.motion = wantMotion;
  state.videoDir = videoDir;
  await writeState(state);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (!alive(child.pid)) {
      fail(`The browser exited before it was ready.\n${await clip(join(verifyDir(), 'browser.log'), true)}`);
    }
    if (await ping(socketPath)) {
      console.log(`browser ${socketPath}`);
      return;
    }
    await sleep(150);
  }
  fail(`Timed out starting Chrome.\n${await clip(join(verifyDir(), 'browser.log'), true)}`);
}

async function browserCommand(action, positionals, flags) {
  const state = await requireServer();
  if (!state.socket || !(await ping(state.socket))) {
    fail('The browser is not running. Run browser start.');
  }
  const timeout = Number(flags.timeout || defaultTimeout);
  if (!Number.isFinite(timeout) || timeout < 1) fail('--timeout must be a positive number of milliseconds.');
  const payload = {
    cmd: action,
    role: flags.role || '',
    name: flags.name || '',
    text: flags.text || '',
    key: flags.key || '',
    attr: flags.attr || '',
    path: positionals[0] || flags.path || '',
    timeout,
  };
  if (action === 'open' && !payload.path) fail('browser open needs a path, such as /games/.');
  if (action === 'click' || action === 'text' || action === 'attr' || action === 'scroll') {
    if (!payload.text && !(payload.role && payload.name)) {
      fail(`${action} needs --role and --name, or --text.`);
    }
  }
  if (action === 'press' && !payload.key) fail('browser press needs --key.');
  if (action === 'storage' && !payload.key) fail('browser storage needs --key.');
  if (action === 'attr' && !payload.attr) fail('browser attr needs --attr.');
  if ((action === 'screenshot' || action === 'snapshot') && !payload.path) {
    fail(`browser ${action} needs a path.`);
  }
  const message = await request(state.socket, payload, timeout + 5000);
  if (message.result) console.log(message.result);
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) flags[key] = true;
    else {
      flags[key] = next;
      index += 1;
    }
  }
  return { positionals, flags };
}

function usage() {
  console.log(`control-savepoint launch
control-savepoint doctor
control-savepoint cleanup
control-savepoint browser start [--motion] [--video <dir>]
control-savepoint browser stop
control-savepoint browser open <path>
control-savepoint browser click --role <role> --name <name>
control-savepoint browser press --key <key>
control-savepoint browser wait --role <role> --name <name>
control-savepoint browser wait --text <text>
control-savepoint browser text --role <role> --name <name>
control-savepoint browser focus
control-savepoint browser url
control-savepoint browser storage --key <key>
control-savepoint browser attr --role <role> --name <name> --attr <attr>
control-savepoint browser scroll --text <text>
control-savepoint browser screenshot --path <file>
control-savepoint browser snapshot --path <file>`);
}

function locate(page, message) {
  if (message.text) return page.getByText(message.text, { exact: true });
  return page.getByRole(message.role, { name: message.name, exact: true });
}

async function only(locator, message, page) {
  await locator.first().waitFor({ state: 'visible', timeout: message.timeout });
  const count = await locator.count();
  if (count !== 1) {
    const label = message.text
      ? `text "${message.text}"`
      : `${message.role} named "${message.name}"`;
    throw new Error(`Expected 1 visible ${label}, found ${count}. URL ${page.url()}`);
  }
  return locator;
}

async function runDaemon() {
  const logPath = join(verifyDir(), 'browser.log');
  await mkdir(verifyDir(), { recursive: true });
  const mirror = createWriteStream(logPath, { flags: 'a' });
  const log = (line) => mirror.write(line + '\n');
  let context;
  let closing = false;
  const shutdown = async (code) => {
    if (closing) return;
    closing = true;
    try {
      await context?.close();
    } catch (error) {
      log(String(error));
    }
    process.exit(code);
  };
  process.on('SIGTERM', () => {
    shutdown(0);
  });
  try {
    const state = await readState();
    if (!state?.url) throw new Error('No server URL is recorded.');
    let playwright;
    try {
      playwright = await import('playwright');
    } catch {
      throw new Error(
        'Playwright is not installed. From .cursor/skills/verify-savepoint run PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install.',
      );
    }
    const videoDir = process.env.SAVEPOINT_VERIFY_VIDEO || '';
    context = await playwright.chromium.launchPersistentContext(join(verifyDir(), 'profile'), {
      channel: 'chrome',
      headless: true,
      viewport: { width: 1440, height: 900 },
      reducedMotion: process.env.SAVEPOINT_VERIFY_MOTION === 'full' ? 'no-preference' : 'reduce',
      baseURL: state.url,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
      recordVideo: videoDir ? { dir: videoDir, size: { width: 1440, height: 900 } } : undefined,
    });
    const page = context.pages()[0] || (await context.newPage());
    const socketPath = join(verifyDir(), 'browser.sock');
    await rm(socketPath, { force: true });
    const sockets = createServer((socket) => {
      let buffer = '';
      let handled = false;
      socket.on('data', (chunk) => {
        if (handled) return;
        buffer += chunk;
        const end = buffer.indexOf('\n');
        if (end < 0) return;
        handled = true;
        const line = buffer.slice(0, end);
        Promise.resolve()
          .then(async () => {
            const message = JSON.parse(line);
            if (message.cmd === 'ping') return { ok: true, result: 'pong' };
            if (message.cmd === 'stop') {
              await context.close();
              let videos = '';
              if (videoDir) {
                const names = await readdir(videoDir).catch(() => []);
                videos = names
                  .filter((name) => name.endsWith('.webm'))
                  .map((name) => join(videoDir, name))
                  .join('\n');
              }
              socket.end(JSON.stringify({ ok: true, result: videos }) + '\n', () => process.exit(0));
              return null;
            }
            return { ok: true, result: await perform(page, message) };
          })
          .then((response) => {
            if (response) socket.end(JSON.stringify(response) + '\n');
          })
          .catch((error) => {
            socket.end(JSON.stringify({ ok: false, error: error.message }) + '\n');
          });
      });
    });
    await new Promise((resolvePromise, reject) => {
      sockets.once('error', reject);
      sockets.listen(socketPath, () => resolvePromise());
    });
    log(`ready ${socketPath}`);
  } catch (error) {
    await appendFile(logPath, String(error.stack || error) + '\n');
    process.exit(1);
  }
}

async function perform(page, message) {
  if (message.cmd === 'open') {
    await page.goto(message.path, { waitUntil: 'domcontentloaded', timeout: message.timeout });
    return page.url();
  }
  if (message.cmd === 'url') return page.url();
  if (message.cmd === 'press') {
    await page.keyboard.press(message.key);
    return page.url();
  }
  if (message.cmd === 'focus') {
    return page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body || element === document.documentElement) return 'none';
      const roles = { A: 'link', BUTTON: 'button', INPUT: 'textbox', TEXTAREA: 'textbox' };
      const role = element.getAttribute('role') || roles[element.tagName] || element.tagName.toLowerCase();
      const name = element.getAttribute('aria-label') || (element.innerText || '').replace(/\s+/g, ' ').trim();
      return `${role} ${name}`.trim();
    });
  }
  if (message.cmd === 'storage') {
    const value = await page.evaluate((key) => localStorage.getItem(key), message.key);
    return value === null ? '(unset)' : value;
  }
  if (message.cmd === 'screenshot') {
    const path = resolve(message.path);
    await mkdir(dirname(path), { recursive: true });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const visible = [...document.images].filter((image) => {
        const box = image.getBoundingClientRect();
        return box.bottom > 0 && box.top < innerHeight && box.width > 0;
      });
      await Promise.all(visible.map((image) => image.decode().catch(() => {})));
    });
    await page.screenshot({ path, type: 'png' });
    return path;
  }
  if (message.cmd === 'snapshot') {
    const path = resolve(message.path);
    await mkdir(dirname(path), { recursive: true });
    const tree = await page.locator('body').ariaSnapshot();
    await writeFile(path, tree.endsWith('\n') ? tree : tree + '\n');
    return path;
  }
  const locator = locate(page, message);
  if (message.cmd === 'wait') {
    await only(locator, message, page);
    return 'visible';
  }
  if (message.cmd === 'click') {
    const target = await only(locator, message, page);
    await target.click({ timeout: message.timeout });
    return page.url();
  }
  if (message.cmd === 'text') {
    const target = await only(locator, message, page);
    return (await target.innerText()).replace(/\s+/g, ' ').trim();
  }
  if (message.cmd === 'attr') {
    const target = await only(locator, message, page);
    const value = await target.getAttribute(message.attr);
    return value === null ? '(none)' : value;
  }
  if (message.cmd === 'scroll') {
    const target = await only(locator, message, page);
    await target.scrollIntoViewIfNeeded();
    return 'scrolled';
  }
  throw new Error(`Unknown browser command "${message.cmd}".`);
}

const daemon = process.argv[2] === 'daemon';
if (daemon) {
  await runDaemon();
} else {
  try {
    const { positionals, flags } = parseArgs(process.argv.slice(2));
    const [command, action, ...rest] = positionals;
    if (flags.help) usage();
    else if (!command) {
      usage();
      process.exitCode = 1;
    } else if (command === 'launch') await launch(flags);
    else if (command === 'doctor') await doctor();
    else if (command === 'cleanup') await cleanup();
    else if (command === 'browser' && action === 'start') await browserStart(flags);
    else if (command === 'browser' && action === 'stop') {
      const state = await readState();
      const videos = await stopBrowser(state || {});
      if (videos) console.log(videos);
      if (state) {
        state.browserPid = 0;
        state.socket = '';
        await writeState(state);
      }
      console.log('stopped');
    } else if (command === 'browser' && action) await browserCommand(action, rest, flags);
    else {
      usage();
      process.exitCode = 1;
    }
  } catch (error) {
    fail(error.message);
  }
}
