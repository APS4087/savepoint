export function mountFilms(main, reduced) {
  const clips = [];
  main.querySelectorAll('.ch-sheet').forEach((sheet, index) => {
    for (const video of sheet.querySelectorAll('video.ch-footage[data-video]')) {
      clips.push({ index, video, wanted: false, failed: false });
    }
  });
  if (!clips.length) return null;

  const connection = navigator.connection;
  const listeners = new AbortController();
  const { signal } = listeners;
  let first = -1, last = -1, backdrop = -1;

  for (const clip of clips) {
    const { video } = clip;
    video.addEventListener('playing', () => {
      const reveal = () => {
        if (clip.wanted && !video.paused && !signal.aborted) video.setAttribute('data-ready', '');
      };
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
      else reveal();
    }, { signal });
    video.addEventListener('error', () => {
      clip.failed = true;
      video.removeAttribute('data-ready');
    }, { signal });
  }

  function sync() {
    const useStills = reduced.matches || connection?.saveData;
    const onPage = !useStills && !document.hidden && !main.inert;
    for (const clip of clips) {
      const { video, index } = clip;
      const visible = (index >= first && index <= last) || index === backdrop;
      const wanted = onPage && visible && !clip.failed;
      if (useStills) video.removeAttribute('data-ready');
      if (wanted === clip.wanted) continue;
      clip.wanted = wanted;
      if (wanted) {
        if (!video.hasAttribute('src')) {
          video.muted = true;
          video.src = video.dataset.video;
        }
        video.play().catch(() => {
          if (clip.wanted && video.paused) video.removeAttribute('data-ready');
        });
      } else video.pause();
    }
  }

  function pause() {
    for (const clip of clips) {
      clip.wanted = false;
      clip.video.pause();
    }
  }

  const gate = new MutationObserver(sync);
  gate.observe(main, { attributes: true, attributeFilter: ['inert'] });
  reduced.addEventListener('change', sync, { signal });
  connection?.addEventListener('change', sync, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  window.addEventListener('pagehide', pause, { signal });
  window.addEventListener('pageshow', sync, { signal });
  return {
    show(from, to, behind) {
      if (from === first && to === last && behind === backdrop) return;
      first = from;
      last = to;
      backdrop = behind;
      sync();
    },
    dispose() {
      listeners.abort();
      gate.disconnect();
      pause();
      for (const { video } of clips) {
        if (!video.hasAttribute('src')) continue;
        video.removeAttribute('src');
        video.load();
      }
    },
  };
}
