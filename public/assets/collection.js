import { createJournal } from './passage.js';
import { createShelfDrawer } from './tray-transition.js';
import { CAMERA_Z, openingLayout, shelfCardPose } from './shelf-layout.js';
import { startShelfOpening } from './shelf-opening.js';
import { sound } from './sound.js';

(() => {
  const stage = document.querySelector('.shelf-stage');
  const platter = document.querySelector('[data-platter]');
  const entries = [...document.querySelectorAll('[data-entry]')];
  if (!stage || !entries.length) return;
  const cartridges = [...document.querySelectorAll('[data-cartridge]')];
  const labelImages = cartridges.map(record => record.querySelector('.card-label img'));
  const anchors = [...document.querySelectorAll('.shelf-anchor')];
  const number = document.querySelector('[data-current-count]');
  const shelf = document.getElementById('shelf-main');
  const initial = document.querySelector('main.ch-main');
  const upcoming = stage.querySelector('[data-open-upcoming]');
  const sheet = document.querySelector('.archive-sheet');
  const indexTrigger = document.querySelector('.index-trigger');
  const cursor = document.querySelector('.object-cursor');
  const status = document.querySelector('[data-announcement]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const games = entries.map((el) => ({
    slug: el.dataset.slug,
    title: el.dataset.title,
    label: new URL(el.dataset.labelSrc, document.baseURI).href,
    href: el.querySelector('.open-chapter').href,
  }));
  const count = games.length;
  const last = count - 1;
  const coastTime = 0.12; // seconds
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const wrap = (n) => ((n % count) + count) % count;
  const nearestStop = (index, around) => index + count * Math.round((around - index) / count);
  const phase = (n, center) => {
    const d = wrap(n - center);
    return d >= count / 2 ? d - count : d;
  };
  const hashIndex = () => anchors.findIndex((a) => '#' + a.id === location.hash);
  const dialog = document.createElement('dialog');
  const hasDialog = typeof dialog.showModal === 'function';
  let scene = null,
    active = 0,
    step = 1,
    position = 0,
    target = 0,
    velocity = 0,
    lastTime = 0;
  let frame = 0,
    warmTimer = 0,
    reducedSnapTimer = 0;
  let pointerX = 0,
    pointerY = 0,
    mx = 0,
    my = 0;
  let requested = null,
    drag = null,
    swallowClick = false,
    lastRest = 0;
  let scrollOrigin = 0,
    scrollLimit = 0,
    nativeY = 0,
    reverseTravel = 0,
    freeMotion = false,
    touchHeld = false;
  let width = innerWidth,
    height = innerHeight;
  let openingProgress = document.documentElement.dataset.shelfOpening === 'boot' ? 0 : 1;
  let opening = null, paperOpening = false, gpuPainted = false;
  let journal,
    locked = false,
    pose = null;

  document.documentElement.classList.add('deck-wired');
  if (hasDialog) {
    dialog.className = 'archive-dialog';
    dialog.setAttribute('aria-labelledby', 'index-heading');
    document.body.append(dialog);
    dialog.append(sheet);
  }

  function select(stop, direction = 0) {
    const index = wrap(stop);
    const old = entries[active],
      entry = entries[index];
    const carryTitleFocus = !locked && !shelf.inert &&
      old !== entry && document.activeElement === old.querySelector('.open-chapter');
    if (old !== entry) {
      if (direction && !locked) sound.effect('pass', direction);
      old.classList.remove('current', 'arrived');
      old.inert = true;
      old.setAttribute('aria-hidden', 'true');
      cartridges[active].classList.remove('front');
    }
    active = index;
    entry.classList.remove('arrived');
    entry.classList.add('current');
    entry.inert = false;
    entry.removeAttribute('aria-hidden');
    if (direction && !reduced.matches) {
      entry.style.setProperty('--enter-y', direction > 0 ? '.11em' : '-.11em');
      entry.classList.add('arrived');
    }
    cartridges[index].classList.add('front');
    number.textContent = String(index + 1).padStart(2, '0');
    if (upcoming) upcoming.href = './upcoming/?from=' + encodeURIComponent(games[index].slug);
    clearTimeout(warmTimer);
    warmTimer = setTimeout(() => journal?.warm(games[index].href), 90);
    if (requested === stop) {
      status.textContent = games[index].title + ', cartridge ' + (index + 1) + ' of ' + count;
      requested = null;
    }
    if (carryTitleFocus) {
      entry.querySelector('.open-chapter').focus({ preventScroll: true });
    }
  }

  function fallback(insertion, velocity, progress = openingProgress) {
    const phone = width < 720 && width / height < 1.08;
    const shellHeight = phone
      ? Math.min(width * 0.756, height * 0.572)
      : Math.min(height * 0.5, width * 0.5);
    const line = openingLayout(progress, width, height, shellHeight, count);
    const speed = reduced.matches ? 0 : clamp(velocity, -4, 4);
    cartridges.forEach((record, i) => {
      const d = phase(i, position),
        distance = Math.abs(d);
      if (!line && distance > 2.38) {
        record.style.display = 'none';
        return;
      }
      const img = labelImages[i];
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
      const current = i === active;
      const card = shelfCardPose(d, phone, reduced.matches ? 0 : pointerX, reduced.matches ? 0 : pointerY, speed, line);
      let x = card.x * width, y = card.y * height;
      let { size: scale, yaw, pitch, roll } = card;
      if (insertion) {
        const { align, clear, tilt, cardY, cardHeight } = insertion;
        if (current) {
          x += (width / 2 - x) * align;
          y += (cardY - y) * align;
          scale += (cardHeight / shellHeight - scale) * align;
          yaw += (-7 * tilt - yaw) * align;
          roll += (-2 * tilt - roll) * align;
          pitch += (3 * tilt - pitch) * align;
        } else {
          x += Math.sign(d) * width * clear;
          y -= height * 0.13 * clear;
        }
      }
      record.style.display = 'block';
      record.style.opacity = String(current ? (insertion?.opacity ?? 1) : 1);
      record.style.height = shellHeight + 'px';
      record.style.left = '0';
      record.style.top = '0';
      record.style.zIndex = String(15 - Math.round(distance * 4));
      record.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) perspective(${shellHeight * CAMERA_Z / 2}px) rotateY(${yaw}deg) rotateX(${-pitch}deg) rotateZ(${-roll}deg) scale(${scale})`;
      record.style.setProperty('--face', Math.abs(yaw) > 90 ? '0' : '1');
    });
  }

  function requestDraw() {
    if (!locked && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (openingProgress < 1 && opening) {
      const next = opening.sample(now, labelImages[active].complete);
      // A late GPU can take over while the prints are tiny. If it misses
      // that beat, finish the move on paper instead of changing shells midair.
      if (openingProgress < .40 && next >= .40 && !gpuPainted) paperOpening = true;
      openingProgress = next;
      if (openingProgress === 1) paperOpening = false;
    }
    const dt = lastTime ? clamp((now - lastTime) / 1000, 0.001, 0.08) : 1 / 60;
    lastTime = now;
    const oldPosition = position;
    const destination = reduced.matches ? Math.round(target) : target;
    if (reduced.matches) {
      position = destination;
      velocity = 0;
    } else {
      // Exact critically damped motion in cartridges and cartridges/second.
      // Changing the destination keeps the current velocity, even between laps.
      const glideTime = freeMotion ? coastTime : 0.09;
      const response = drag?.active ? 0.018 : glideTime;
      const decay = Math.exp(-dt / response);
      const offset = position - destination;
      const slope = velocity + offset / response;
      position = destination + (offset + slope * dt) * decay;
      velocity = (velocity - slope * dt / response) * decay;
      if (Math.abs(position - destination) < 0.00025 && Math.abs(velocity) < 0.003) {
        position = destination;
        velocity = 0;
      }
    }
    const next = Math.round(position);
    if (next !== Math.round(oldPosition)) select(next, Math.sign(position - oldPosition));
    const moving = position !== destination || velocity !== 0;
    if (freeMotion && !moving && !reduced.matches && !touchHeld && !drag) {
      freeMotion = false;
      lastRest = next;
      replaceHash('#' + anchors[wrap(next)].id);
    }
    pointerX += (mx - pointerX) * 0.19;
    pointerY += (my - pointerY) * 0.19;
    paint(pose, velocity);
    if (openingProgress < 1 || moving || Math.abs(pointerX - mx) + Math.abs(pointerY - my) > 0.002)
      requestDraw();
    else lastTime = 0;
  }

  function paint(insertion, velocity = 0) {
    pose = insertion;
    if (scene && !paperOpening) {
      scene.render({
        position,
        insertion,
        entry: openingProgress,
        pointerX,
        pointerY,
        velocity,
        reduced: reduced.matches,
      });
      if (gpuPainted && !stage.classList.contains('rendered')) stage.classList.add('rendered');
    } else fallback(insertion, velocity);
  }
  function measureStage() {
    const bounds = stage.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    scrollOrigin = anchors[0].offsetTop;
    step = last ? Math.max(1, (anchors[last].offsetTop - scrollOrigin) / last) : 1;
    scrollLimit = document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight;
  }
  // The browser scrolls a few laps of empty space. Only the input offset is
  // recentered; the renderer keeps moving through 9, 10, 11 (or 0, -1, -2).
  function inOuterLap(slot) {
    return slot < -count || slot >= 2 * count;
  }
  function writeScroll(slot) {
    window.scrollTo({ top: Math.round(scrollOrigin + slot * step), behavior: 'instant' });
    nativeY = window.scrollY;
  }
  function recenterNativeTrack() {
    if (locked || dialog.open || touchHeld || !last) return;
    const slot = (window.scrollY - scrollOrigin) / step;
    if (inOuterLap(slot)) writeScroll(wrap(slot));
  }
  function alignScroll(stop, center = false) {
    const near = nearestStop(stop, (window.scrollY - scrollOrigin) / step);
    writeScroll(center || inOuterLap(near) ? wrap(stop) : near);
    reverseTravel = 0;
  }
  function restoreSelection(slug, { moveViewport = true } = {}) {
    if (dialog.open) dialog.close();
    document.documentElement.classList.remove('index-open');
    measureStage();
    const index = games.findIndex((game) => game.slug === slug);
    position = target = lastRest = nearestStop(index >= 0 ? index : active, position);
    velocity = 0;
    freeMotion = false;
    requested = null;
    select(lastRest);
    if (moveViewport) alignScroll(lastRest, true);
    scene?.resize();
    paint(null);
  }
  function replaceHash(hash) {
    if (location.hash === hash) return;
    const url = new URL(location.href);
    url.hash = hash;
    history.replaceState(history.state, '', url);
  }
  function moveTo(stop, { immediate = false, announce = true, record = true } = {}) {
    if (locked || dialog.open) return;
    const next = last ? stop : 0;
    clearTimeout(reducedSnapTimer);
    freeMotion = false;
    if (record) replaceHash('#' + anchors[wrap(next)].id);
    requested = announce ? next : null;
    target = next;
    lastRest = next;
    alignScroll(next, !record);
    if (immediate || reduced.matches) {
      if (announce && wrap(next) !== active) sound.effect('pass', Math.sign(next - position));
      position = next;
      velocity = 0;
      select(next);
      paint(null);
    }
    requestDraw();
  }
  function scheduleReducedSnap() {
    clearTimeout(reducedSnapTimer);
    if (!reduced.matches || !freeMotion || touchHeld || drag?.active || locked || dialog.open) return;
    reducedSnapTimer = setTimeout(() => {
      const distance = target - lastRest;
      let chosen = Math.round(target);
      if (chosen === lastRest && Math.abs(distance) > Math.min(0.14, 56 / step))
        chosen += Math.sign(distance);
      moveTo(chosen, { announce: false });
    }, 160);
  }
  function travelBy(delta) {
    // A deliberate reversal takes up the distance still ahead of the hand.
    // Velocity changes continuously as the shelf turns around.
    if (!reduced.matches && delta * (target - position) < 0) {
      reverseTravel += Math.abs(delta) * step;
      if (reverseTravel >= 3) target = position;
    } else reverseTravel = 0;
    target += delta;
    requested = null;
    freeMotion = true;
    requestDraw();
    if (reduced.matches) scheduleReducedSnap();
  }
  function onWheel(event) {
    if (!last || locked || dialog.open || reduced.matches || drag?.active ||
        event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    // Trackpads supply their own momentum packets. Every packet, including
    // subpixel travel, feeds the same unbounded destination as the last one.
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    event.preventDefault();
    travelBy(event.deltaY * unit / step);
  }
  function onScroll() {
    if (dialog.open || locked) return;
    const y = clamp(window.scrollY, 0, scrollLimit);
    const delta = (y - nativeY) / step;
    nativeY = y;
    if (!last || !delta || drag?.active) return;
    travelBy(delta);
    // Native touch and accessibility scrolling get several laps of runway.
    // Leave the compositor alone during a fling unless it hits a physical end.
    if (y <= 1 || y >= scrollLimit - 1) writeScroll(wrap((y - scrollOrigin) / step));
  }

  function measure(restore = false) {
    if (locked || shelf.hidden) return;
    measureStage();
    if (restore && !dialog.open) {
      const idx = hashIndex();
      const stop = idx >= 0 ? nearestStop(idx, position) : Math.round(target);
      moveTo(stop, { immediate: true, announce: false, record: false });
    } else nativeY = window.scrollY;
    scene?.resize();
    requestDraw();
  }

  function load(index, animate = true) {
    if (locked) return;
    if (index === active) replaceHash('#' + anchors[index].id);
    else moveTo(nearestStop(index, position), { immediate: true, announce: false });
    status.textContent = 'Opening ' + games[index].title;
    journal.open(games[index].href, { animate });
  }
  function plain(event) {
    return (
      !event.defaultPrevented && event.button === 0 &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
    );
  }

  upcoming?.addEventListener('click', (event) => {
    if (plain(event) && !locked) {
      event.preventDefault();
      // Preserve the cartridge visible at activation, even during a glide.
      replaceHash('#' + anchors[active].id);
      drawer.open(upcoming.href, event.detail !== 0);
    }
  });

  entries.forEach((entry, i) =>
    entry.querySelectorAll('a').forEach((link) =>
      link.addEventListener('click', (event) => {
        if (!plain(event)) return;
        event.preventDefault();
        load(i, event.detail !== 0);
      }),
    ),
  );
  cartridges.forEach((record, i) =>
    record.addEventListener('click', (event) => {
      if (!plain(event)) return;
      event.preventDefault();
      if (swallowClick && event.detail) return;
      if (active === i) load(i, event.detail !== 0);
      else moveTo(nearestStop(i, position), { immediate: event.detail === 0 });
    }),
  );
  shelf.querySelectorAll('[data-step]').forEach((button) =>
    button.addEventListener('click', (event) => {
      moveTo((requested ?? Math.round(position)) + Number(button.dataset.step), {
        immediate: event.detail === 0,
      });
    }),
  );
  function hit(x, y) {
    if (scene && stage.classList.contains('rendered')) return scene.hitTest(x, y);
    const record = document.elementFromPoint(x, y)?.closest('[data-cartridge]');
    return record ? Number(record.dataset.cartridge) : null;
  }
  function pointerMove(event) {
    if (!drag || drag.id !== event.pointerId) {
      if (
        event.pointerType === 'mouse' &&
        event.target.closest('[data-platter]') &&
        !dialog.open &&
        !locked
      ) {
        mx = clamp((event.clientX / width) * 2 - 1, -1, 1);
        my = clamp((event.clientY / height) * 2 - 1, -1, 1);
        const index = hit(event.clientX, event.clientY);
        cursor.classList.toggle('shown', index !== null);
        if (index !== null) {
          cursor.textContent = index === active ? 'Open' : 'Select';
          cursor.style.transform = `translate(${event.clientX + 16}px,${event.clientY + 14}px)`;
        }
        requestDraw();
      }
      return;
    }
    const dx = drag.x - event.clientX,
      dy = drag.y - event.clientY;
    if (!drag.active) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8 && event.pointerType === 'touch') {
        drag = null;
        return;
      }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      drag.active = true;
      freeMotion = true;
      platter.setPointerCapture(event.pointerId);
      platter.classList.add('is-dragging');
      cursor.classList.remove('shown');
    }
    const movement = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    const normalized = movement / Math.max(135, width * (width < 700 ? 0.5 : 0.26));
    const t = event.timeStamp,
      value = last ? drag.start + normalized : 0;
    const dt = Math.max(0.004, (t - drag.time) / 1000);
    const speed = (value - drag.last) / dt;
    drag.speed += (speed - drag.speed) * -Math.expm1(-dt / 0.045);
    drag.last = value;
    drag.time = t;
    target = value;
    requestDraw();
  }
  platter.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || locked) return;
    clearTimeout(reducedSnapTimer);
    if (!reduced.matches) {
      // Putting a hand on a moving cartridge catches it at its painted pose.
      if (position !== target || velocity !== 0) freeMotion = true;
      target = position;
      velocity = 0;
      requested = null;
      reverseTravel = 0;
    }
    swallowClick = false;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: position,
      last: position,
      time: event.timeStamp,
      speed: 0,
      active: false,
    };
  });
  function pointerEnd(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const state = drag;
    drag = null;
    platter.classList.remove('is-dragging');
    if (platter.hasPointerCapture(event.pointerId)) platter.releasePointerCapture(event.pointerId);
    if (state.active) {
      swallowClick = true;
      if (reduced.matches) {
        let next = Math.round(target);
        if (next === Math.round(state.start) && Math.abs(target - state.start) > 0.17)
          next += Math.sign(target - state.start);
        moveTo(next);
      } else {
        const age = Math.max(0, event.timeStamp - state.time) / 1000;
        const releaseSpeed = state.speed * Math.exp(-age / 0.065);
        target += clamp(releaseSpeed * 0.18, -1.4, 1.4);
        const brakingPoint = position + velocity * coastTime;
        if (velocity * releaseSpeed > 0 && velocity * (brakingPoint - target) > 0)
          target = brakingPoint;
      }
    } else if (scene && stage.classList.contains('rendered') && plain(event)) {
      const i = hit(event.clientX, event.clientY);
      if (i !== null) {
        if (i === active) load(i);
        else moveTo(nearestStop(i, position));
      }
    }
    requestDraw();
    if (reduced.matches) scheduleReducedSnap();
  }
  window.addEventListener('pointermove', pointerMove, { passive: true });
  window.addEventListener('pointerup', pointerEnd);
  window.addEventListener('pointercancel', (event) => {
    if (drag && drag.id !== event.pointerId) return;
    drag = null;
    platter.classList.remove('is-dragging');
    onScroll();
    requestDraw();
    if (reduced.matches) scheduleReducedSnap();
  });
  // Between native gestures there is time to move the document back into its
  // middle laps without absorbing any of the browser's momentum.
  for (const name of ['touchstart', 'touchend', 'touchcancel']) {
    shelf.addEventListener(
      name,
      (event) => {
        if (name === 'touchstart' && !touchHeld) recenterNativeTrack();
        touchHeld = event.touches.length > 0;
        if (reduced.matches) scheduleReducedSnap();
        else if (!touchHeld && freeMotion) requestDraw();
      },
      { passive: true },
    );
  }
  platter.addEventListener('pointerleave', () => {
    cursor.classList.remove('shown');
    if (!drag) {
      mx = my = 0;
      requestDraw();
    }
  });
  platter.addEventListener('dragstart', (event) => event.preventDefault());
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || dialog.open || locked || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (event.shiftKey && key !== ' ') return;
    if (key === ' ' && event.target.closest?.('button, input, select, textarea, [contenteditable]'))
      return;
    const current = Math.round(position);
    const next = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      PageDown: current + 1,
      PageUp: current - 1,
      ' ': current + (event.shiftKey ? -1 : 1),
      Home: nearestStop(0, position),
      End: nearestStop(last, position),
    }[key];
    if (next === undefined) return;
    event.preventDefault();
    moveTo(next, { immediate: true });
  });

  function showIndex(hash = '#index') {
    if (!hasDialog || locked) return;
    clearTimeout(reducedSnapTimer);
    freeMotion = false;
    target = position;
    velocity = 0;
    cursor.classList.remove('shown');
    if (!dialog.open) {
      dialog.showModal();
      sound.effect('lift');
      document.documentElement.classList.add('index-open');
    }
    replaceHash(hash);
    dialog.scrollTop = 0;
    sheet.querySelector('[data-dismiss]').focus({ preventScroll: true });
  }
  function closeIndex() {
    sound.effect('pass', -1);
    if (dialog.open) dialog.close();
    document.documentElement.classList.remove('index-open');
    moveTo(Math.round(position), { immediate: true, announce: false });
    indexTrigger.focus({ preventScroll: true });
  }
  if (hasDialog) {
    sheet.querySelectorAll('[data-load-game]').forEach((link) =>
      link.addEventListener('click', (event) => {
        if (!plain(event) || !dialog.open) return;
        event.preventDefault();
        dialog.close();
        document.documentElement.classList.remove('index-open');
        load(Number(link.dataset.loadGame), event.detail !== 0);
      }),
    );
    document.querySelectorAll('[data-index-open]').forEach((a) =>
      a.addEventListener('click', (event) => {
        if (plain(event)) {
          event.preventDefault();
          showIndex();
        }
      }),
    );
    sheet.querySelector('[data-dismiss]').addEventListener('click', (event) => {
      event.preventDefault();
      closeIndex();
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeIndex();
    });
  }
  function lockShelf(value) {
    locked = value;
    if (value) {
      if (openingProgress < 1) opening?.skip();
      clearTimeout(warmTimer);
      clearTimeout(reducedSnapTimer);
      freeMotion = touchHeld = false;
      target = position;
      velocity = 0;
      requested = null;
      cancelAnimationFrame(frame);
      frame = 0;
      drag = null;
      platter.classList.remove('is-dragging');
      cursor.classList.remove('shown');
    } else {
      status.textContent = '';
      lastTime = 0;
      requestDraw();
    }
  }
  const drawer = createShelfDrawer({ shelf, trigger:upcoming, selectShelf:restoreSelection, lockShelf });
  if (initial) {
    // The parked shelf can measure and paint its cartridge without scrolling the chapter.
    shelf.hidden = false;
    restoreSelection(initial.dataset.slug, { moveViewport: false });
    lockShelf(true);
  }
  journal = createJournal({ initial, shelf, drawer, paintCartridge:paint, selectShelf:restoreSelection, lockShelf });
  drawer.start();
  function restore() {
    if (locked || shelf.hidden) return;
    measure(true);
    if (location.hash === '#index' || location.hash === '#about') showIndex('#index');
  }
  shelf.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('scrollend', recenterNativeTrack);
  window.addEventListener('resize', () => measure(false));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted || !locked) restore();
  });
  window.addEventListener('hashchange', () => {
    if (locked || shelf.hidden) return;
    if (location.hash === '#index' || location.hash === '#about') showIndex(location.hash);
    else {
      if (dialog.open) dialog.close();
      document.documentElement.classList.remove('index-open');
      measure(true);
    }
  });
  reduced.addEventListener('change', () => {
    clearTimeout(reducedSnapTimer);
    if (reduced.matches && !locked && !dialog.open)
      moveTo(Math.round(target), { immediate: true, announce: false });
    requestDraw();
  });
  restore();
  opening = startShelfOpening(reduced, () => {
    openingProgress = 1;
    paperOpening = false;
    paint(pose, velocity);
    requestDraw();
  });
  if (!opening) openingProgress = 1;
  labelImages.forEach((image, index) => {
    const record = cartridges[index];
    function finishPrint() {
      record.classList.remove('print-pending');
      record.classList.toggle('print-failed', !image.naturalWidth);
    }
    if (image.getAttribute('src') && image.complete) finishPrint();
    else {
      image.addEventListener('load', finishPrint, { once:true });
      image.addEventListener('error', finishPrint, { once:true });
    }
  });
  import('./cartridge-scene.js')
    .then(async ({ createCartridgeScene }) => {
      scene = await createCartridgeScene(document.getElementById('cartridge-scene'), games, {
        readInitialState: () => ({
          position, insertion:pose, entry:openingProgress,
          pointerX, pointerY, velocity, reduced:reduced.matches,
        }),
        onPresent: () => {
          gpuPainted = true;
          if (!paperOpening) stage.classList.add('rendered');
        },
        onPending: state => {
          gpuPainted = false;
          fallback(state.insertion, state.velocity, state.entry);
          stage.classList.remove('rendered');
        },
        onLost: () => {
          gpuPainted = false;
          scene = null;
          stage.classList.remove('rendered');
          fallback(pose, velocity);
          requestDraw();
        },
      });
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (locked) paint(pose);
      else requestDraw();
    })
    .catch(() => {
      stage.classList.remove('rendered');
      requestDraw();
    });
})();
