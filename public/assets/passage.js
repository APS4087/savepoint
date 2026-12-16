import { mountScenes } from './chapter-scenes.js';
import { cartridgePassage, thumbnailPassage } from './passage-motion.js';
import { sound } from './sound.js';

const cache = new Map();
const destination = (href) => new URL(href, document.baseURI);
const pathOf = (href) => destination(href).pathname.replace(/index\.html$/, '');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const plain = (event) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

function fetchChapter(href) {
  const url = destination(href);
  url.hash = '';
  if (!cache.has(url.href)) {
    const request = (async () => {
      const response = await fetch(url, {
        credentials: 'same-origin',
        signal: globalThis.AbortSignal?.timeout?.(8000),
      });
      if (!response.ok) throw new Error('Chapter could not be loaded');
      // Template content stays inert while its image, video and link paths are
      // resolved relative to the standalone page that supplied them.
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const fragment = template.content;
      const main = fragment.querySelector('main.ch-main');
      if (!main || !main.querySelector('.ch-cover-art')) throw new Error('Invalid chapter');
      const baseHref = fragment.querySelector('base[href]')?.getAttribute('href') || '';
      const assetBase = new URL(baseHref, response.url).href;
      main.dataset.chapterUrl = assetBase;
      for (const element of main.querySelectorAll('[href], [src], [poster], [data-video], [data-poster]')) {
        for (const name of ['href', 'src', 'poster', 'data-video', 'data-poster']) {
          const value = element.getAttribute(name);
          if (value) element.setAttribute(name, new URL(value, assetBase).href);
        }
      }
      return {
        main,
        title: fragment.querySelector('title').textContent,
        description: fragment.querySelector('meta[name="description"]')?.content || '',
      };
    })();
    cache.set(url.href, request);
    request.catch(() => cache.delete(url.href));
  }
  return cache.get(url.href);
}

export function createJournal({
  shelf = null,
  drawer = null,
  initial = null,
  paintCartridge,
  selectShelf,
  lockShelf,
} = {}) {
  const base = document.querySelector('base') || document.createElement('base');
  base.href = new URL('.', document.baseURI).href;
  if (!base.isConnected) document.head.prepend(base);
  const root = document.documentElement;
  const description = document.querySelector('meta[name="description"]');
  const home = {
    title: shelf?.dataset.pageTitle ?? document.title,
    description: shelf?.dataset.description ?? description.content,
    url: new URL('games/', base.href).href,
  };
  const homePath = shelf ? pathOf(home.url) : '';
  const detachChapter = new WeakMap();
  const readingPositions = new Map();
  let nextVisit = 0;
  const visitId = () => String(performance.timeOrigin) + '/' + ++nextVisit;
  function currentVisit() {
    if (!history.state?.journalVisit) {
      history.replaceState({ ...history.state, journalVisit: visitId() }, '');
    }
    return history.state.journalVisit;
  }
  let readingVisit = currentVisit();
  let current = initial;
  let currentPath = initial ? pathOf(location.href) : '';
  let pending = null;
  let motion = null;
  let busy = false;
  let generation = 0;
  let warmed = '';
  let warmImage = null;
  root.classList.add('journal-ready');
  history.scrollRestoration = 'manual';

  function warm(href) {
    if (href === warmed || navigator.connection?.saveData) return;
    warmed = href;
    fetchChapter(href)
      .then((record) => {
        if (href !== warmed) return;
        warmImage = new Image();
        warmImage.decoding = 'async';
        warmImage.src = record.main.querySelector('.ch-cover-art').getAttribute('src');
        warmImage.decode?.().catch(() => {});
      })
      .catch(() => {
        if (warmed === href) warmed = '';
      });
  }
  function lock(value) {
    busy = value;
    root.classList.toggle('passage-running', value);
    if (shelf) {
      shelf.inert = value || !!current;
      lockShelf(value || !!current);
    }
    if (current) current.inert = value;
  }
  function rememberReading(y) {
    if (!current) return;
    readingPositions.set(readingVisit, y);
  }
  function push(href) {
    // During a glide the last painted pixel can precede its scroll event.
    const leaveAt = window.scrollY;
    rememberReading(leaveAt);
    history.replaceState({ ...history.state, journalY: leaveAt }, '');
    history.pushState(
      { journalFrom: location.href, journalY: 0, journalVisit: visitId() },
      '',
      href,
    );
  }
  function bind(node, followFragment) {
    detachChapter.set(node, mountScenes(node, reduced, followFragment));
    const next = node.querySelector('.ch-next');
    next.addEventListener('pointerenter', () => warm(next.href), { once: true });
    next.addEventListener('focus', () => warm(next.href), { once: true });
    next.addEventListener('click', (event) => {
      if (!plain(event)) return;
      event.preventDefault();
      if (!busy) open(next.href, { animate: !!event.detail, thumbnail: next.querySelector('img') });
    });
    if (shelf)
      node.querySelector('.ch-return').addEventListener('click', (event) => {
        if (!plain(event) || pathOf(event.currentTarget.href) !== homePath) return;
        event.preventDefault();
        if (busy || awaitingShelf) return;
        const link = event.currentTarget;
        const from = history.state?.journalFrom;
        if (from && pathOf(from) === homePath && destination(from).hash === link.hash) {
          // Preserve the real shelf history entry, including any local preview query.
          awaitingShelf = true;
          instantReturn = !event.detail;
          history.back();
        } else {
          push(link.href);
          showShelf(link.href, !!event.detail);
        }
      });
  }
  function dispose(node) {
    if (!node) return;
    detachChapter.get(node)?.();
    node.remove();
  }
  function timeline(effect, reverse, duration, done, otherEnd = null, route = '', chapterY = 0) {
    let lastTime = performance.now();
    let progress = reverse ? 1 : 0;
    let end = reverse ? 0 : 1;
    let frame = 0;
    function finish() {
      cancelAnimationFrame(frame);
      motion = null;
      effect.paint(end);
      effect.clear();
      if (end === (reverse ? 0 : 1)) done();
      else otherEnd();
    }
    function tick(now) {
      const dt = Math.max(0, now - lastTime);
      lastTime = now;
      const travel = route ? (end ? 960 : 725) : duration;
      progress = Math.min(1, Math.max(0, progress + ((end ? 1 : -1) * dt) / travel));
      if (progress === end) return finish();
      effect.paint(progress);
      frame = requestAnimationFrame(tick);
    }
    motion = {
      finish,
      route,
      chapterY,
      aim(value) {
        end = value ? 1 : 0;
        lastTime = performance.now();
      },
    };
    effect.paint(progress);
    frame = requestAnimationFrame(tick);
  }
  function focusPage(node) {
    node.focus({ preventScroll: true });
  }
  function landOnShelf(node) {
    sound.score(null);
    dispose(node);
    current = pending = null;
    currentPath = '';
    document.body.classList.remove('chapter-page');
    document.body.classList.add('collection-page');
    shelf.classList.remove('shelf-parked');
    document.title = home.title;
    description.content = home.description;
    paintCartridge(null);
    lock(false);
    shelf.querySelector('.current .open-chapter')?.focus({ preventScroll: true });
  }
  function landOnChapter(node, href, record, scroll = 0) {
    sound.score(node);
    if (current !== node) dispose(current);
    if (shelf) shelf.classList.add('shelf-parked');
    current = node;
    currentPath = pathOf(href);
    readingVisit = currentVisit();
    pending = null;
    document.body.classList.remove('collection-page');
    document.body.classList.add('chapter-page');
    node.classList.remove('passage-cover', 'passage-pending', 'passage-return');
    document.title = record.title;
    description.content = record.description;
    lock(false);
    const section = destination(href).hash;
    const anchor = section && document.getElementById(decodeURIComponent(section.slice(1)));
    if (anchor && !scroll) anchor.scrollIntoView();
    else window.scrollTo({ top: scroll, behavior: 'instant' });
    if (!detachChapter.has(node)) bind(node, Boolean(anchor && !scroll));
    focusPage(node);
  }

  async function open(
    href,
    { animate = true, thumbnail = null, traversing = false, scroll = 0 } = {},
  ) {
    if (busy) return;
    const turn = ++generation;
    const fromShelf = !!shelf && !current;
    const cartridge = fromShelf ? shelf.querySelector('.shelf-entry.current') : current?.querySelector('.ch-next');
    const isInsertion = fromShelf && animate && !reduced.matches;
    sound.effect(isInsertion ? 'lift' : 'insert');
    // Start the stream inside the activating gesture, behind the moving card.
    if (cartridge && pathOf(cartridge.querySelector('a')?.href || cartridge.href) === pathOf(href)) {
      sound.score(cartridge, isInsertion ? .4 : 0);
    } else sound.score(null);
    if (!traversing) push(href);
    lock(true);
    try {
      const record = await fetchChapter(href);
      if (turn !== generation) return;
      const node = document.importNode(record.main, true);
      pending = node;
      node.classList.add('passage-cover', 'passage-pending');
      node.inert = true;
      document.body.append(node);
      const photo = node.querySelector('.ch-cover-art');
      if (photo.decode) await photo.decode();
      if (turn !== generation) return;
      const arrive = () => landOnChapter(node, href, record, scroll);
      if (
        !animate ||
        reduced.matches ||
        document.hidden ||
        scroll > 0 ||
        (!fromShelf && !thumbnail)
      ) {
        arrive();
        return;
      }
      const effect = fromShelf
        ? cartridgePassage(node, shelf, paintCartridge)
        : thumbnailPassage(node, thumbnail);
      // Set the first frame before making the destination visible. The decoded
      // image stays mounted from the first sliver through scrolling the chapter.
      if (fromShelf) timeline(effect, false, 960, arrive, () => landOnShelf(node), pathOf(href));
      else timeline(effect, false, 655, arrive);
      node.classList.remove('passage-pending');
    } catch {
      if (turn !== generation) return;
      if (pending) dispose(pending);
      pending = null;
      lock(false);
      location.replace(href);
    }
  }

  function showShelf(href, animate) {
    sound.score(null);
    sound.effect('release');
    const slug = destination(href).hash.replace(/^#shelf-/, '');
    const node = current;
    // Transfer the chapter's current viewport to its own scrollport before the
    // window is repositioned on the shelf. Sticky cuts, video frames, open
    // notes and the actual reading position all stay in place during ejection.
    const chapterY = node ? Math.max(0, -node.getBoundingClientRect().top) : 0;
    lock(true);
    if (node) {
      rememberReading(chapterY);
      for (const dialog of node.querySelectorAll('dialog[open]')) dialog.close();
      node.classList.add('passage-return');
      node.scrollTop = chapterY;
    }
    document.body.classList.add('collection-page');
    document.body.classList.remove('chapter-page');
    shelf.classList.remove('shelf-parked');
    shelf.hidden = false;
    selectShelf(slug || node?.dataset.slug);
    const arrive = () => landOnShelf(node);
    if (!node || !animate || reduced.matches || document.hidden) return arrive();
    const record = { title: document.title, description: description.content };
    timeline(
      cartridgePassage(node, shelf, paintCartridge),
      true,
      725,
      arrive,
      () => landOnChapter(node, location.href, record, chapterY),
      currentPath,
      chapterY,
    );
  }

  // History traversal can supersede an image decode or an animation, including
  // repeated Back/Forward while the old and new documents share the screen.
  let instantReturn = false;
  let awaitingShelf = false;
  window.addEventListener(
    'scroll',
    () => {
      if (current && !busy) readingPositions.set(readingVisit, scrollY);
    },
    { passive: true },
  );
  window.addEventListener('popstate', (event) => {
    awaitingShelf = false;
    const target = pathOf(location.href);
    if (target === homePath || target === drawer?.path) sound.score(null);
    if (current && !busy && target !== currentPath) rememberReading(window.scrollY);
    if (drawer && target === drawer.path) {
      if (current || busy) {
        ++generation;
        motion?.finish();
        if (pending) { dispose(pending); pending = null; }
        if (current) showShelf(home.url, false);
        else lock(false);
      }
      drawer.follow();
      return;
    }
    if (drawer?.visible) {
      drawer.leave(target === homePath);
      if (target === homePath) return;
    }
    const savedY = readingPositions.get(event.state?.journalVisit) ?? event.state?.journalY ?? 0;
    if (
      motion?.route &&
      (target === homePath || target === motion.route) &&
      (target === homePath || Math.abs(savedY - motion.chapterY) < 1)
    ) {
      if (target !== homePath) sound.score(pending || current);
      motion.aim(target !== homePath);
      if (reduced.matches) motion.finish();
      return;
    }
    const wasBusy = busy;
    ++generation;
    if (motion) motion.finish();
    if (pending) {
      dispose(pending);
      pending = null;
    }
    lock(false);
    if (shelf && pathOf(location.href) === homePath) {
      if (current || wasBusy) showShelf(location.href, !instantReturn);
      instantReturn = false;
    } else if (currentPath !== pathOf(location.href)) {
      if (!current && shelf) selectShelf(pathOf(location.href).split('/').filter(Boolean).pop());
      open(location.href, { animate: !current && !savedY, traversing: true, scroll: savedY });
    } else if (current && !location.hash) {
      window.scrollTo({ top: savedY, behavior: 'instant' });
    }
  });
  function finishMotion() {
    motion?.finish();
  }
  window.addEventListener('resize', finishMotion);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finishMotion();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) finishMotion();
  });
  if (current) {
    sound.score(current);
    bind(current, Boolean(location.hash && !history.state?.journalY));
  }
  return { open, warm };
}
