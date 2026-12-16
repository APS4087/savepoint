import { createReelPassage } from './reel-passage.js';
import { sound } from './sound.js';

export function enableReels(room) {
  // Fragment navigation exposes the illustrated spread even before enhancement.
  if (typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return null;
  const links = new Map([...room.querySelectorAll('[data-reel-open]')].map(link => [link.dataset.reelOpen, link]));
  const dialogs = new Map([...room.querySelectorAll('[data-reel-dialog]')].map(dialog => [dialog.dataset.reelDialog, dialog]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let active = null;
  let closeRequested = false;
  for (const dialog of dialogs.values()) dialog.close();
  room.classList.add('reels-ready');

  function pause() {
    if (active) for (const video of active.videos) video.pause();
  }

  function updatePlayback() {
    if (!active) return;
    const usePosters = reduced.matches || connection?.saveData;
    for (const video of active.videos) {
      if (usePosters || document.hidden || active.leaving) {
        video.pause();
        if (usePosters) video.parentElement.classList.remove('has-picture');
      } else {
        if (!video.hasAttribute('src')) video.src = video.dataset.src;
        if (video.paused) video.play().catch(() => {});
      }
    }
  }

  function dismiss(restoreFocus) {
    if (!active) return;
    const { dialog, videos, link, passage } = active;
    active = null;
    sound.score(null);
    sound.dock();
    for (const video of videos) {
      video.parentElement.classList.remove('has-picture');
      video.pause();
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    }
    passage.restore();
    dialog.close();
    if (restoreFocus) link.focus({ preventScroll:true });
  }

  function returnToTray(animate) {
    if (!active) return;
    if (!active.leaving) sound.effect('release');
    sound.score(null);
    pause();
    active.leaving = true;
    active.passage.moveTo(0, animate && !reduced.matches, () => dismiss(true));
  }

  function sync({ animate = true, keyboardEntry = false } = {}) {
    if (room.hidden) return;
    const slug = location.hash.startsWith('#reel-') ? location.hash.slice(6) : '';
    const next = dialogs.get(slug);
    if (!next) {
      closeRequested = false;
      returnToTray(animate);
      return;
    }
    if (active?.dialog === next) {
      if (active.leaving && !closeRequested) {
        active.leaving = false;
        sound.score(next);
        active.passage.moveTo(1, animate && !reduced.matches);
      }
      updatePlayback();
      return;
    }
    closeRequested = false;
    dismiss(false);
    const link = links.get(slug);
    const videos = [...next.querySelectorAll('video[data-src]')];
    const passage = createReelPassage(link, next);
    sound.dock(next);
    sound.effect('insert');
    sound.score(next, animate && !reduced.matches ? .32 : 0);
    active = { dialog:next, videos, link, passage, leaving:false };
    const focusTarget = keyboardEntry ? next.querySelector('[data-close-reel]') : next;
    focusTarget.focus({ preventScroll:true });
    updatePlayback();
    passage.moveTo(1, animate && !reduced.matches);
  }

  function closeReel(animate) {
    if (!active) return;
    if (closeRequested || active.leaving) {
      if (!animate) returnToTray(false);
      return;
    }
    const slug = active.dialog.dataset.reelDialog;
    closeRequested = true;
    if (history.state?.upcomingReel === slug) {
      returnToTray(animate);
      history.back();
    } else {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(history.state, '', url);
      sync({ animate });
    }
  }

  function plainClick(event) {
    return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }
  for (const link of links.values()) {
    const resetLanding = () => link.classList.remove('reel-landing');
    link.addEventListener('pointerleave', resetLanding);
    link.addEventListener('blur', resetLanding);
    link.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState({...history.state, upcomingReel:link.dataset.reelOpen}, '', link.href);
      sync({ animate:event.detail !== 0, keyboardEntry:event.detail === 0 });
    });
  }
  for (const dialog of dialogs.values()) {
    for (const video of dialog.querySelectorAll('video[data-src]')) {
      const showPicture = () => {
        if (active?.dialog === dialog && !video.paused && video.readyState >= 2) {
          video.parentElement.classList.add('has-picture');
        }
      };
      video.addEventListener('playing', () => {
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(showPicture);
        else showPicture();
      });
      video.addEventListener('error', () => video.parentElement.classList.remove('has-picture'));
    }
    dialog.querySelector('[data-close-reel]').addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      closeReel(event.detail !== 0);
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeReel(false); });
  }
  window.addEventListener('hashchange', () => sync());
  window.addEventListener('resize', () => active?.passage.finishOnResize());
  window.addEventListener('pageshow', () => sync({animate:false}));
  window.addEventListener('pagehide', pause);
  reduced.addEventListener('change', () => {
    if (reduced.matches) active?.passage.finishOnResize();
    updatePlayback();
  });
  connection?.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) active?.passage.finishOnResize();
    updatePlayback();
  });
  return { sync, dismiss };
}
