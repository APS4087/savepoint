const wheelTravel = 0.64;
const wheelResponseMs = 185;

// Drive the real document offset so sticky photographs, focus, and browser
// history all see the same position. The chapter paints in this same frame.
export function createReadingScroll(main, reduced, schedule) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const viewport = document.scrollingElement;
  let motion = null;
  let wheelFraction = 0;

  function stop() {
    motion = null;
    wheelFraction = 0;
  }
  function available() {
    return !reduced.matches && !main.inert && !document.hidden;
  }
  function limit() {
    return Math.max(0, viewport.scrollHeight - viewport.clientHeight);
  }
  function advance(now) {
    if (!motion) return false;
    // A browser find, focus change, or native jump takes ownership immediately.
    if (!available() || Math.abs(window.scrollY - motion.written) > 1) {
      stop();
      return false;
    }
    const dt = Math.max(0, now - motion.time);
    motion.position += (motion.target - motion.position) * -Math.expm1(-dt / wheelResponseMs);
    motion.time = now;
    const done = Math.abs(motion.target - motion.position) < .55;
    window.scrollTo({ top: done ? motion.target : motion.position, behavior: 'instant' });
    motion.written = window.scrollY;
    if (done) motion = null;
    return !done;
  }
  function wheel(event) {
    if (event.defaultPrevented || !event.cancelable || !available() ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
        event.target.closest?.('dialog, video[controls], audio[controls], input, select, textarea, [contenteditable]')) {
      stop();
      return;
    }
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    const distance = event.deltaY * unit * wheelTravel;
    const y = window.scrollY;
    const max = limit();
    if ((distance < 0 && y <= 0) || (distance > 0 && y >= max)) {
      stop();
      return;
    }
    event.preventDefault();
    // Reverse on the first opposing wheel packet. Trackpad momentum is
    // already present in the input, so there is no extra fling on release.
    if (motion && (Math.abs(y - motion.written) > 1 ||
        distance * (motion.target - y) < 0)) stop();
    // At slow trackpad speeds, several packets may add up to one CSS pixel.
    const precise = distance + (wheelFraction * distance > 0 ? wheelFraction : 0);
    const pixels = Math.trunc(precise);
    wheelFraction = precise - pixels;
    if (!pixels) return;
    if (!motion) {
      motion = { position: y, target: y, written: y, time: performance.now() };
    }
    const maxLead = viewport.clientHeight * .9;
    const lead = Math.max(-maxLead, Math.min(maxLead, motion.target - y + pixels));
    motion.target = Math.max(0, Math.min(max, y + lead));
    schedule();
  }
  main.addEventListener('wheel', wheel, { passive: false, signal });
  for (const type of ['pointerdown', 'keydown', 'focusin']) {
    document.addEventListener(type, stop, { capture: true, passive: true, signal });
  }
  for (const type of ['hashchange', 'popstate', 'pagehide', 'resize']) {
    window.addEventListener(type, stop, { signal });
  }
  document.addEventListener('visibilitychange', stop, { signal });
  reduced.addEventListener('change', stop, { signal });
  return {
    advance,
    dispose() {
      stop();
      listeners.abort();
    },
  };
}
