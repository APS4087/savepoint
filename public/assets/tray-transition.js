import { enableReels } from './upcoming.js';
import { sound } from './sound.js';

function smoothStep(t, start, end) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function createShelfDrawer({ shelf, trigger, selectShelf, lockShelf }) {
  const room = document.getElementById('upcoming-tray');
  const tray = room.querySelector('.tray-table > .tray-object');
  const pocket = trigger.querySelector('.drawer-window');
  const miniature = pocket.querySelector('.tray-object');
  const back = room.querySelector('.tray-back');
  const home = new URL('games/', document.baseURI);
  const trayURL = new URL('upcoming/', document.baseURI);
  const slots = [...room.querySelectorAll('[data-reel-open]')];
  const slugs = new Set([...shelf.querySelectorAll('[data-entry]')].map(entry => entry.dataset.slug));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const description = document.querySelector('meta[name="description"]');
  const session = String(performance.timeOrigin);
  const player = enableReels(room);
  let progress = 0, goal = 0, frame = 0;
  let source, destination, clipped, shelfWidth, shelfHeight;
  let keyboardReturn = false;
  let awaitingBack = false;

  function setPage(element) {
    document.title = element.dataset.pageTitle;
    description.content = element.dataset.description;
  }

  function prepareLinks() {
    const slug = new URL(location.href).searchParams.get('from');
    const homeURL = new URL(home);
    if (slugs.has(slug)) homeURL.hash = 'shelf-' + slug;
    back.href = history.state?.drawerSession === session ? history.state.drawerFrom : homeURL.href;
    const url = new URL(location.href);
    for (const slot of slots) {
      url.hash = 'reel-' + slot.dataset.reelOpen;
      slot.href = url.href;
    }
    url.hash = 'upcoming-tray';
    for (const close of room.querySelectorAll('[data-close-reel]')) close.href = url.href;
  }

  function measure() {
    tray.style.removeProperty('transform');
    source = miniature.getBoundingClientRect();
    destination = tray.getBoundingClientRect();
    clipped = 100 * Math.max(0, source.bottom - pocket.getBoundingClientRect().bottom) / source.height;
  }

  // The full tray moves in viewport coordinates. Its lower edge starts clipped
  // by the measured paper slit. The same shelf canvas stays lit underneath.
  function paint(t) {
    const travel = 1 - (1 - smoothStep(t, 0, 1)) ** 1.65;
    const left = (source.left - destination.left) * (1 - travel);
    const lift = Math.min(23, destination.height * .055) * Math.sin(Math.PI * t);
    const top = (source.top - destination.top) * (1 - travel) - lift;
    const sx = 1 + (source.width / destination.width - 1) * (1 - travel);
    const sy = 1 + (source.height / destination.height - 1) * (1 - travel);
    tray.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0) scale(' + sx + ',' + sy + ')';
    const cut = clipped - (clipped + 25) * smoothStep(t, 0, .46);
    tray.style.clipPath = 'inset(-25% -24% ' + cut + '%)';
    room.style.setProperty('--drawer-paper', smoothStep(t, .035, .55));
    room.style.setProperty('--drawer-heading', smoothStep(t, .37, .76));
  }

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    progress = goal;
    tray.inert = false;
    room.classList.remove('drawer-moving');
    tray.style.removeProperty('transform');
    tray.style.removeProperty('clip-path');
    room.style.removeProperty('--drawer-paper');
    room.style.removeProperty('--drawer-heading');
    if (goal) {
      if (!room.querySelector(':modal')) room.focus({ preventScroll:true });
    } else {
      room.hidden = true;
      document.documentElement.classList.remove('drawer-open');
      shelf.inert = false;
      lockShelf(false);
      trigger.focus({ preventScroll:true });
    }
  }

  function move(open, animate) {
    const target = Number(open);
    if (target === goal && (frame || progress === target)) {
      if (frame && !animate) settle();
      return;
    }
    if (open && room.hidden) room.hidden = false;
    if (animate || !open) sound.effect('tray', open ? 1 : -1);
    if (!frame) measure();
    cancelAnimationFrame(frame);
    goal = target;
    document.body.classList.toggle('upcoming-page', open);
    setPage(open ? room : shelf);
    if (open) {
      shelf.inert = true;
      lockShelf(true);
      document.documentElement.classList.add('drawer-open');
      shelfWidth = innerWidth;
      shelfHeight = innerHeight;
      room.focus({ preventScroll:true });
    } else player?.dismiss(false);
    if (!animate || progress === target || reduced.matches || document.hidden || !source.width || !destination.width) {
      settle();
      return;
    }
    room.classList.add('drawer-moving');
    tray.inert = true;
    const start = performance.now(), from = progress;
    const duration = Math.abs(target - from) * (open ? 800 : 640);
    paint(progress);
    function tick(now) {
      const fraction = Math.min(1, Math.max(0, (now - start) / duration));
      progress = from + (target - from) * fraction;
      if (fraction === 1) { settle(); return; }
      paint(progress);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function follow(animate = true) {
    awaitingBack = false;
    prepareLinks();
    const alreadyInTray = goal === 1;
    // A bookmarked reel opens on its final frame geometry, including after refresh.
    const reel = slots.some(slot => slot.hash === location.hash);
    if (reel && frame && goal === 1) settle();
    move(true, animate && !reel);
    player?.sync({ animate:alreadyInTray && animate });
  }

  function leave(animate = true) {
    awaitingBack = false;
    const slug = location.hash.replace(/^#shelf-/, '');
    const selected = shelf.querySelector('.shelf-entry.current').dataset.slug;
    if ((slugs.has(slug) && slug !== selected) || shelfWidth !== innerWidth || shelfHeight !== innerHeight) {
      selectShelf(slugs.has(slug) ? slug : selected);
    }
    move(false, animate && !keyboardReturn);
    keyboardReturn = false;
  }

  back.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!goal || awaitingBack) return;
    keyboardReturn = event.detail === 0;
    if (history.state?.drawerSession === session && !location.hash) {
      awaitingBack = true;
      history.back();
    }
    else {
      history.pushState(null, '', back.href);
      leave();
    }
  });
  function finishMotion() { if (frame) settle(); }
  window.addEventListener('resize', finishMotion);
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishMotion(); });
  reduced.addEventListener('change', () => { if (reduced.matches) finishMotion(); });

  return {
    path: trayURL.pathname,
    get visible() { return !room.hidden; },
    start() {
      room.classList.add('shelf-drawer');
      shelf.hidden = false;
      if (!room.hidden) {
        const from = new URL(location.href).searchParams.get('from');
        selectShelf(slugs.has(from) ? from : undefined);
        follow(false);
      }
    },
    open(href, animate) {
      history.pushState({ drawerFrom:location.href, drawerSession:session }, '', href);
      follow(animate);
    },
    follow, leave,
  };
}
