const duration = 2400;
const stackHold = duration * .27;

export function startShelfOpening(reduced, onSkip) {
  const root = document.documentElement;
  if (root.dataset.shelfOpening !== 'boot') return null;
  if (reduced.matches || document.hidden) {
    delete root.dataset.shelfOpening;
    return null;
  }
  root.dataset.shelfOpening = 'entering';
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true, capture: true };
  let last = null, elapsed = 0, held = 0;
  function finish() {
    listeners.abort();
    delete root.dataset.shelfOpening;
  }
  function skip() {
    if (listeners.signal.aborted) return;
    finish();
    onSkip();
  }
  function sample(now, ready) {
    // A slow first GPU frame should not jump past the turn. Let a late
    // print use a short extra beat while all ten cards are still tiny.
    let step = last === null ? 0 : Math.min(80, Math.max(0, now - last));
    last = now;
    if (!ready && elapsed <= stackHold && elapsed + step > stackHold) {
      const wait = Math.min(elapsed + step - stackHold, 450 - held);
      held += wait;
      step -= wait;
    }
    elapsed += step;
    const progress = Math.min(1, elapsed / duration);
    if (progress === 1) finish();
    else if (progress >= .78 && root.dataset.shelfOpening !== 'landing') root.dataset.shelfOpening = 'landing';
    return progress;
  }
  for (const event of ['pointerdown', 'wheel', 'keydown', 'click', 'hashchange', 'pagehide']) {
    window.addEventListener(event, skip, options);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) skip(); }, options);
  reduced.addEventListener('change', skip, options);
  return { sample, skip };
}
