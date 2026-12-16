import { cartridgeSounds } from './cartridge-sounds.js';

// One mixer survives shelf, chapter and tray navigation. Nothing is requested
// for a cartridge simply passing through the shelf or warming its artwork.
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const key = 'savepoint.sound';
const button = document.createElement('button');
button.type = 'button';
button.className = 'sound-toggle';
button.setAttribute('aria-label', 'Sound');
button.innerHTML = '<span aria-hidden="true"></span><i aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></i>';
const label = button.querySelector('span');
let muted = false;
try { muted = localStorage.getItem(key) === 'off'; } catch { /* Session only. */ }
let ctx, standby, master, music, playEffect;
let selection = null, voice = null, onPaper = false;
let lastGesture = 0;

function updateButton() {
  const on = !muted && ctx?.state === 'running';
  button.dataset.state = muted ? 'off' : on ? 'on' : 'ready';
  button.setAttribute('aria-pressed', String(on));
  label.textContent = muted ? 'Sound off' : on ? 'Sound on' : 'Sound';
}

const createEngine = () => new AudioEngine({ latencyHint: 'interactive' });

// The first audio-device lookup can block a whole gesture. Let an entrance
// prepare a suspended context while its artwork is decoding. Only wake()
// connects the mixer or resumes playback in response to input.
function prepare() {
  if (muted || ctx || standby || document.hidden || !AudioEngine) return;
  try {
    standby = createEngine();
    standby.suspend().catch(() => {});
  } catch { /* Some browsers require creation within the gesture itself. */ }
}

function wake() {
  if (muted || document.hidden || !AudioEngine) return;
  if (!ctx) {
    try { ctx = standby ?? createEngine(); standby = null; }
    catch { button.hidden = true; return; }
    master = ctx.createGain();
    master.connect(ctx.destination);
    music = ctx.createGain();
    music.gain.value = onPaper ? .6 : 1;
    music.connect(master);
    playEffect = cartridgeSounds(ctx, master);
    ctx.addEventListener('statechange', () => {
      updateButton();
      if (ctx.state === 'running') playScore();
    });
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  else playScore();
  updateButton();
}

function ramp(gain, value, seconds) {
  const now = ctx.currentTime;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
  else {
    const held = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(held, now);
  }
  gain.setTargetAtTime(value, now, seconds / 4);
}

function release(old, seconds) {
  if (!old) return;
  const { player, gain, input } = old;
  function dispose() {
    player.pause();
    player.removeAttribute('src');
    player.load();
    input.disconnect();
    gain.disconnect();
  }
  if (player.paused || !player.currentTime || !seconds) return dispose();
  ramp(gain.gain, 0, seconds);
  setTimeout(dispose, seconds * 1000);
}

function fadeIn(gain, time) {
  const { at, intro, level } = selection;
  const now = ctx.currentTime;
  const start = Math.max(now, at);
  const elapsed = time + start - now + 1.15;
  // Follow the recording's timeline even after a pause or buffering.
  // Bring up a quiet opening, then ease back before the first swell.
  const blend = Math.max(0, Math.min(1, (elapsed - 4.5) / 7));
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(0, start);
  gain.linearRampToValueAtTime(intro + (level - intro) * blend, start + 1.15);
  if (intro === level || elapsed >= 11.5) return;
  if (elapsed < 4.5) gain.setValueAtTime(intro, now + 4.5 - time);
  gain.linearRampToValueAtTime(level, now + 11.5 - time);
}

function playScore() {
  if (!selection || selection.finished || muted || document.hidden || ctx?.state !== 'running') return;
  if (!voice) {
    // Official previews stream directly, separately from the silent films.
    const player = new Audio();
    player.crossOrigin = 'anonymous';
    player.preload = 'none';
    player.src = selection.url;
    const input = ctx.createMediaElementSource(player);
    const gain = ctx.createGain();
    input.connect(gain).connect(music);
    gain.gain.value = 0;
    const clip = voice = { player, gain, input, pending: false };
    player.addEventListener('playing', () => {
      if (voice === clip) fadeIn(gain.gain, player.currentTime);
    });
    player.addEventListener('timeupdate', () => {
      if (voice === clip && player.duration - player.currentTime < 1.8) ramp(gain.gain, 0, 1.55);
    });
    player.addEventListener('ended', () => {
      if (voice !== clip) return;
      selection.finished = true;
      voice = null;
      release(clip, 0);
    });
  }
  const current = voice;
  if (current.pending || !current.player.paused) return;
  current.pending = true;
  current.player.play().catch(error => {
    if (voice !== current || error.name === 'AbortError' || error.name === 'NotAllowedError') return;
    // An unavailable stream should never interrupt the reel or its controls.
    selection.finished = true;
    voice = null;
    release(current, 0);
  }).finally(() => { current.pending = false; });
}

function paper(quiet) {
  if (quiet === onPaper) return;
  onPaper = quiet;
  if (music) ramp(music.gain, quiet ? .6 : 1, .65);
}

function score(element, delay = 0) {
  const name = element?.dataset.score;
  const url = name ? new URL(name, new URL('./audio/', import.meta.url)).href : null;
  if (url === (selection?.url ?? null)) return;
  release(voice, .36);
  voice = null;
  selection = url ? {
    url, level: 10 ** (Number(element.dataset.gainDb) / 20),
    intro: 10 ** (Number(element.dataset.introDb ?? element.dataset.gainDb) / 20),
    at: (ctx?.currentTime || 0) + delay, finished: false,
  } : null;
  paper(false);
  playScore();
}

function effect(kind, direction) {
  if (muted || document.hidden) return;
  // A wheel alone can unlock some browsers. Others wait for a tap or key.
  if (!ctx && kind === 'pass') wake();
  if (ctx && (ctx.state === 'running' || performance.now() - lastGesture < 160)) playEffect(kind, direction);
}

function gesture(event) {
  if (muted || !event.isTrusted || event.target.closest?.('.sound-toggle') ||
      event.metaKey || event.ctrlKey || event.altKey || event.key === 'Tab') return;
  if (ctx?.state === 'running' && (!selection || selection.finished || voice && !voice.player.paused)) return;
  if (event.type === 'wheel' && ctx) return;
  if (event.type !== 'wheel') lastGesture = performance.now();
  wake();
}

button.addEventListener('click', () => {
  muted = !muted && ctx?.state === 'running';
  try { localStorage.setItem(key, muted ? 'off' : 'on'); } catch { /* Session only. */ }
  if (muted) {
    ramp(master.gain, 0, .09);
    release(voice, .09);
    voice = null;
  } else {
    if (master) ramp(master.gain, 1, .06);
    if (selection) selection.finished = false;
    wake();
    ctx?.resume().then(() => effect('pass')).catch(() => {});
  }
  updateButton();
});

function sleep() {
  voice?.player.pause();
  ctx?.suspend().catch(() => {});
}
function restore() {
  if (ctx && !muted && !document.hidden) wake();
}

if (AudioEngine) {
  document.body.append(button);
  updateButton();
  for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click', 'wheel']) {
    window.addEventListener(event, gesture, { capture: true, passive: true });
  }
  window.addEventListener('pagehide', sleep);
  window.addEventListener('pageshow', restore);
  document.addEventListener('visibilitychange', () => document.hidden ? sleep() : restore());
}

export const sound = { prepare, effect, score, paper, dock: (host = document.body) => {
  if (AudioEngine && button.parentNode !== host) host.append(button);
} };
