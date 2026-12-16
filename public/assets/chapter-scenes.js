import { mountFilms } from './chapter-films.js';
import { createReadingScroll } from './reading-scroll.js';
import { sound } from './sound.js';

const clamp = (value) => Math.min(1, Math.max(0, value));

function easeBetween(start, end, value) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// The incoming photograph has the same clipped shoulder as the cartridge.
// Its edge is flat at both ends of the scroll, including in reverse.
function cutEdge(progress, width, height, index) {
  if (progress === 0 || progress === 1) return '';
  const bend = Math.sin(Math.PI * progress);
  const tilt = bend * Math.min(height * 0.092, width * 0.1);
  const key = bend * Math.min(height * 0.033, width * 0.045);
  const edge = (x) => tilt * (index % 2 ? 1 - x : x);
  const points = [
    [0, edge(0) + key * 0.7], [key, edge(key / width)],
    [width * 0.65, edge(0.65)], [width * 0.65 + key, edge(0.65) + key],
    [width * 0.80 - key, edge(0.80) + key], [width * 0.80, edge(0.80)],
    [width, edge(1)], [width, height], [0, height],
  ];
  return 'polygon(' + points.map(([x, y]) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px').join(',') + ')';
}

export function mountScenes(main, reduced, followFragment) {
  const reel = main.querySelector('.ch-cover');
  const scenes = Array.from(reel.querySelectorAll('.ch-sheet'), (sheet) => ({
    sheet,
    photo: sheet.querySelector('.ch-photo'),
    frame: sheet.querySelector('.ch-frame'),
    entry: -1,
    exit: -1,
  }));
  const topline = main.querySelector('.ch-topline');
  const count = reel.querySelector('[data-scene-count]');
  const captureIndex = scenes.findIndex(({ sheet }) => sheet.classList.contains('ch-capture'));
  const backdropIndex = scenes.findIndex(({ sheet }) => sheet.hasAttribute('data-capture-backdrop'));
  const backdrop = scenes[backdropIndex]?.sheet;
  const films = mountFilms(main, reduced);
  const scroll = createReadingScroll(main, reduced, schedule);
  let height = 1, width = 1, stride = 1, reveal = 1, origin = 0, reelHeight = 1;
  let linkCenter = 0;
  let current = -1;
  let readingY = null;
  let frame = 0;

  function draw(now = performance.now()) {
    frame = 0;
    if (main.matches('.passage-cover, .passage-return')) return;
    if (scroll.advance(now)) schedule();
    const y = window.scrollY - origin;
    readingY = y;
    const surface = reelHeight - y > linkCenter ? 'film' : 'paper';
    if (topline.dataset.surface !== surface) topline.dataset.surface = surface;
    // A short story can be readable while the top controls still sit on film.
    sound.paper(y + height - reelHeight >= Math.min(240, height * .28));
    const inReel = y > -height * .9 && y < reelHeight - height * .25;
    const index = Math.max(0, Math.min(scenes.length - 1, Math.floor((y + reveal * 0.47) / stride)));
    const usingBackdrop = backdropIndex >= 0 && !reduced.matches && y > captureIndex * stride - reveal;
    backdrop?.toggleAttribute('data-behind-captures', usingBackdrop);
    if (index !== current) {
      current = index;
      count.textContent = String(index + 1).padStart(2, '0');
    }
    let firstVisible = -1, lastVisible = -1;
    for (const [i, scene] of scenes.entries()) {
      const position = y - i * stride;
      const entry = i === 0 ? 1 : clamp(1 + position / reveal);
      const nextEntry = i === scenes.length - 1 ? 0 : clamp(1 + (position - stride) / reveal);
      if (inReel && entry - nextEntry > .10) {
        if (firstVisible === -1) firstVisible = i;
        lastVisible = i;
      }
      if (reduced.matches) continue;
      const exit = i === scenes.length - 1 ? 0 : clamp(position / stride);
      scene.sheet.toggleAttribute('data-covered', exit === 1 && !(usingBackdrop && i === backdropIndex));
      if (entry === scene.entry && exit === scene.exit) continue;
      scene.entry = entry;
      scene.exit = exit;
      // The two transparent spreads share one background. Clear the old prints
      // precisely where the next sheet starts crossing them.
      if (captureIndex >= 0 && i >= captureIndex && i < scenes.length - 1) {
        scene.frame.style.clipPath = nextEntry ? `inset(0 0 ${(nextEntry * 100).toFixed(3)}% 0)` : '';
      }
      if (i === captureIndex) {
        // Keep the game at full resolution as the light falls and the prints appear.
        scene.photo.style.transform = entry < 1 ? `translateY(${((entry - 1) * reveal).toFixed(2)}px)` : '';
        scene.sheet.toggleAttribute('data-unexposed', entry === 0);
        reel.style.setProperty('--capture-matte', easeBetween(.03, .70, entry).toFixed(4));
        scene.sheet.style.setProperty('--capture-presence', easeBetween(.30, .78, entry).toFixed(4));
        scene.sheet.style.setProperty('--capture-reveal', easeBetween(.30, .94, entry).toFixed(4));
        scene.sheet.style.setProperty('--capture-legend', easeBetween(.48, .86, entry).toFixed(4));
        continue;
      }
      // A longer physical swipe exposes one screenful of film. The sheet's
      // edge and the artwork inside it still follow the same reveal.
      const edgeShift = (1 - entry) * (height - reveal);
      scene.photo.style.transform = edgeShift ? `translateY(${edgeShift.toFixed(2)}px)` : '';
      scene.photo.style.clipPath = i ? cutEdge(entry, width, height, i) : '';
      if (scene.sheet.classList.contains('ch-capture')) continue;
      // A fresh picture is nearly stationary behind the advancing edge. The
      // outgoing photograph moves a little further into its existing crop.
      const drift = i === backdropIndex ? 0 : exit;
      const shift = -(1 - entry) * height * 0.88 - drift * height * 0.014;
      const scale = 1 + drift * 0.042;
      scene.frame.style.transform = entry === 1 && drift === 0
        ? ''
        : `translate3d(0,${shift.toFixed(2)}px,0) scale(${scale.toFixed(5)})`;
    }
    films?.show(firstVisible, lastVisible, inReel && usingBackdrop ? backdropIndex : -1);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function measure() {
    if (main.matches('.passage-cover, .passage-return')) return;
    cancelAnimationFrame(frame);
    const box = scenes[0].sheet.getBoundingClientRect();
    // Rotating a phone changes a whole scene's height. Carry the same
    // point in the cut across that resize, including a half-open recording.
    const keepPlace = readingY !== null && Math.abs(width - box.width) > 1 &&
      readingY >= 0 && readingY <= reelHeight - height;
    const progress = keepPlace ? readingY / stride : null;
    height = Math.max(1, box.height);
    width = Math.max(1, box.width);
    const gap = parseFloat(getComputedStyle(scenes[1].sheet).marginTop);
    stride = height + gap;
    reveal = height * (parseFloat(getComputedStyle(reel).getPropertyValue('--reveal-length')) || 1);
    origin = reel.getBoundingClientRect().top + window.scrollY;
    reelHeight = reel.offsetHeight;
    const link = topline.querySelector('.ch-return').getBoundingClientRect();
    linkCenter = link.top + link.height / 2;
    if (progress !== null) window.scrollTo({ top: origin + progress * stride, behavior: 'instant' });
    reel.toggleAttribute('data-capture-motion', captureIndex > 0 && !reduced.matches);
    for (const scene of scenes) {
      scene.entry = scene.exit = -1;
      if (reduced.matches) {
        scene.sheet.removeAttribute('data-covered');
        scene.sheet.removeAttribute('data-unexposed');
        scene.photo.style.removeProperty('clip-path');
        scene.photo.style.removeProperty('transform');
        scene.frame.style.removeProperty('clip-path');
        scene.frame.style.removeProperty('transform');
      }
    }
    draw();
  }
  function alignFragment(event) {
    // Scrolling to a sticky element's current box can land on a later shot.
    // Resolve in-page links against the sheet's place in the unpinned reel.
    if (main.inert || main.matches('.passage-cover, .passage-return')) return;
    if (event && new URL(event.oldURL).pathname !== location.pathname) return;
    const target = scenes.findIndex(({ sheet }) => '#' + sheet.id === location.hash);
    if (target >= 0) window.scrollTo({ top: origin + target * stride, behavior: 'instant' });
    else if (location.hash === '#story') main.querySelector('#story')?.scrollIntoView({ behavior: 'instant' });
  }
  const skip = main.querySelector('.skip-link');
  function repeatSkip(event) {
    if (event.currentTarget.hash === location.hash) alignFragment();
  }
  skip.addEventListener('click', repeatSkip);
  window.addEventListener('hashchange', alignFragment);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', measure);
  const resize = new ResizeObserver(measure);
  resize.observe(scenes[0].sheet);
  measure();
  // A fresh URL can align before the sticky reel adds its space between scenes.
  if (followFragment) alignFragment();
  return () => {
    films?.dispose();
    scroll.dispose();
    cancelAnimationFrame(frame);
    resize.disconnect();
    skip.removeEventListener('click', repeatSkip);
    window.removeEventListener('hashchange', alignFragment);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', measure);
    reduced.removeEventListener('change', measure);
  };
}

