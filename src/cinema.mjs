import { document, e, pad, scoreData } from './shared.mjs';
import { ticketPrint, ticketStack } from './ticket-stock.mjs';
import { filmReel } from './film-reel.mjs';

// A stack reload deals the saved selection again. History returns and
// links into an open screening should keep their first frame.
const opening = `<script>(() => {
  const nav = performance.getEntriesByType('navigation')[0]?.type;
  const picked = location.hash || new URLSearchParams(location.search).has('show');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || nav === 'back_forward' ||
      (location.hash && !location.hash.startsWith('#ticket-')) ||
      (picked && nav !== 'reload')) return;
  const root = document.documentElement;
  root.dataset.admission = 'boot';
  window.addEventListener('pagereveal', event => {
    if (event.viewTransition) window.ticketArrival = event.viewTransition.finished;
  }, {once: true});
  setTimeout(() => { if (root.dataset.admission === 'boot') delete root.dataset.admission; }, 3600);
})();</script>`;

const left = '<svg aria-hidden="true" width="25" height="20" viewBox="0 0 25 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M24 10H2m8-8-8 8 8 8"/></svg>';
const star = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 0 3.4 8.1 8.6.9-6.5 5.9L19.4 24 12 19.4 4.6 24l1.9-9.1L0 9l8.6-.9Z"/></svg>';

function renderTicket(item, index) {
  const { slug, title, year, kind, paper, format } = item;
  const seq = pad(index+1);
  return `<button class="ticket" type="button" data-slug="${slug}" data-kind="${kind}" data-title="${e(title)}"${scoreData(item)}
      aria-label="Open ${e(title)}, ${kind}, ${year}" aria-haspopup="dialog" style="--stock:${paper}"
      ${index ? 'inert aria-hidden="true"' : ''}>
    <span class="ticket-face" aria-hidden="true">
      <span class="ticket-main">
        <span class="theatre">${star} Savepoint Cinema ${star}</span>
        <span class="ticket-image">
          <img src="../assets/cinema/${slug}.webp" draggable="false" fetchpriority="${index===0?'high':'auto'}" alt="">
        </span>
        <span class="bill-title">${e(title)}</span>
      </span>
      <span class="stub">
        <span class="admit">Admit One</span>
        <span class="stub-date"><span>${kind}</span><strong>${year}</strong><span>${e(format)}</span></span>
        <span class="stub-id"><span class="barcode"></span>SP · ${year} · ${seq}</span>
      </span>
    </span>
  </button>`;
}

function stills({slug,frames}, index) {
  // Small offcuts from the same reel as the featured print.
  return [index % frames.length, (index+1) % frames.length].map(frame =>
    `<span class="film-still" data-from="${slug}"><img src="../assets/cinema/${slug}-${frame+1}.webp" alt="" draggable="false" decoding="async"></span>`
  ).join('');
}

function print(item, index) {
  const { slug, title, kind, by, credit, alt, note, music, cast, soundtrack } = item;
  const cue = soundtrack && (soundtrack.artist === music ? soundtrack.title :
    soundtrack.title.split(' [')[0] + ' — ' + soundtrack.artist);
  const base = '../assets/cinema/' + slug;
  return `<template id="view-${slug}">
    <div class="projection" data-film="${slug}">
      <div class="projection-gate">
        <img class="feature-art" src="${base}.webp" alt="${e(alt)}">
        <video class="feature-clip" muted loop playsinline disablepictureinpicture disableremoteplayback
          preload="none" data-src="${base}.mp4" poster="${base}-scene.webp" aria-hidden="true"></video>
      </div>
    </div>
    <div class="screen-sheet">
      ${filmReel(item, left)}
      <section class="screen-credits" aria-label="Credits">
        <div class="synopsis">
          <span class="edition">Nº ${pad(index+1)} &nbsp; / &nbsp; ${e(title)}</span>
          <p>${e(note)}</p>
        </div>
        <dl>
          <div><dt>${kind === 'Series' ? 'Created' : 'Directed'} by</dt><dd>${e(by)}</dd></div>
          <div><dt>Starring</dt><dd>${e(cast)}</dd></div>
          <div><dt>Score by</dt><dd>${e(music)}</dd></div>
          ${cue ? `<div><dt>Track</dt><dd>${e(cue)}</dd></div>` : ''}
          <div><dt>Footage</dt><dd>${e(credit)}</dd></div>
        </dl>
        <button type="button" class="next-print"><small>Next</small> <span></span>${left}</button>
      </section>
      <div class="next-roll">
        <div class="preview-pin">
          <div class="preview-stage">
            <div class="preview-type">
              <div class="preview-heading"><span>Up next</span><span class="preview-hint">Scroll to open</span>${left}</div>
              <div class="preview-name"><h3></h3></div>
            </div>
            <button type="button" class="preview-pass">
              <span class="preview-track" aria-hidden="true"><span>${star}</span></span>
              <span class="ticket" aria-hidden="true"></span>
            </button>
            <div class="preview-shot" aria-hidden="true"></div>
          </div>
        </div>
        <div class="preview-feed"></div>
      </div>
    </div>
  </template>`;
}

export function renderCinema(items) {
  return document({
    page:'cinema', base:'../', script:'cinema', title:'Movies & Series — Savepoint',
    description:'Tickets for Bill’s favorite movies and series, from ' + items[0].title + ' to ' + items.at(-1).title + '.',
    preload: opening + `<link rel="preload" as="font" type="font/woff2" crossorigin href="../assets/fonts/barlow-condensed.woff2">
      <link rel="preload" as="font" type="font/woff2" crossorigin href="../assets/fonts/instrument-serif.woff2">
      <link rel="preload" as="image" href="../assets/cinema/${items[0].slug}.webp">`,
    body: `<main class="box-office">
      <header class="cinema-head">
        <a class="archive-back" href="../">${left} Savepoint</a>
        <h1>Movies <em>&amp;</em> Series</h1>
      </header>
      <div class="pile">
        ${ticketPrint('../')}
        ${ticketStack()}
        <div class="deck" aria-label="Tickets" role="group">
          <div class="film-stills" aria-hidden="true">${items.map(stills).join('')}</div>
          ${items.map(renderTicket).join('')}
        </div>
      </div>
      <footer class="cinema-foot">
        <div class="filters" role="group" aria-label="Show tickets">
          <button data-kind="All" aria-pressed="true">All</button>
          <button data-kind="Movie" aria-pressed="false">Movies</button>
          <button data-kind="Series" aria-pressed="false">Series</button>
        </div>
        <span class="tip" aria-hidden="true"><span>Scroll or drag to browse</span><span>Swipe to browse · Tap to open</span></span>
        <div class="browse" role="group" aria-label="Browse tickets">
          <button data-step="-1" aria-label="Previous ticket">${left}</button>
          <span class="count"><span class="number">01</span><span class="slash">/</span><span class="total">${pad(items.length)}</span></span>
          <button data-step="1" aria-label="Next ticket">${left}</button>
        </div>
      </footer>
      <p role="status" aria-live="polite" class="sr-only"></p>
      <noscript><ol>${items.map(i=>`<li>${e(i.title)} (${i.year}) — ${e(i.by)}</li>`).join('')}</ol></noscript>
    </main>
    <dialog class="screening" aria-labelledby="screen-title" autofocus>
      <button class="ticket-back" type="button">${left} Tickets</button>
      <div class="show"></div>
    </dialog>
    ${items.map(print).join('')}`,
  });
}
