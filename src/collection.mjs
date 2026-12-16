import { chapter, document, e, pad, scoreData } from './shared.mjs';
import { renderUpcomingTray } from './upcoming-tray.mjs';
import { renderUpcomingRoom, trayDescription, trayTitle } from './upcoming.mjs';

const labelUrl = (game) => './assets/labels/' + game.slug + '.webp';
const shortTitle = (game) => (game.edition ? game.lines.join(' ') : game.title);
const titleLanguage = (game) => (game.slug === 'fmv' ? ' lang="zh-Hans"' : '');
const shelfTitle = 'Savepoint — Bill’s game journal';
const shelfDescription = 'Bill’s favorite games across Steam, Xbox, and Nintendo Switch 2.';
const cartridgeBack = '<span class="card-back"><i class="mold-mark">SP</i><i class="pin-bank"></i></span>';
// Set the opening pose before the first paint. Native history returns and
// direct links to the index keep their normal first frame.
const openingHead = `<script>(() => {
  const nav = performance.getEntriesByType('navigation')[0]?.type;
  const from = document.referrer && new URL(document.referrer);
  const returning = from && from.origin === location.origin &&
    ['games/', 'upcoming/'].some(path => from.pathname.startsWith(new URL('.', document.baseURI).pathname + path));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || nav === 'back_forward' ||
      (returning && nav !== 'reload') || (location.hash && !/^#shelf(?:-|$)/.test(location.hash))) return;
  const root = document.documentElement;
  root.dataset.shelfOpening = 'boot';
  setTimeout(() => { if (root.dataset.shelfOpening === 'boot') delete root.dataset.shelfOpening; }, 3500);
})();</script>`;

function cartridge(game, index) {
  return `<a class="cartridge print-pending${index === 0 ? ' front' : ''}" data-cartridge="${index}"
      href="${chapter('./', game)}" tabindex="-1" aria-hidden="true" draggable="false">
    <span class="card-stock">
      ${cartridgeBack}
      <span class="card-front"><span class="card-label" data-title="${e(shortTitle(game))}"><img ${index < 2 ? 'src' : 'data-src'}="${e(labelUrl(game))}"
        width="960" height="1200" alt="" draggable="false"></span><i class="grip-mark"></i></span>
    </span>
  </a>`;
}

function caption(game, index, label) {
  return `<article class="shelf-entry${index === 0 ? ' current' : ''}" data-entry="${index}"
      data-slug="${e(game.slug)}" data-title="${e(game.title)}" data-label-src="${e(labelUrl(game))}"${scoreData(game)}
      ${index ? 'inert aria-hidden="true"' : ''}>
    <h2 class="record-title"${titleLanguage(game)}><a class="open-chapter"
      href="${chapter('./', game)}" aria-label="${e('Open ' + game.title + ' chapter')}">${e(shortTitle(game))}<span class="title-cue" aria-hidden="true">+</span></a></h2>
    <p class="shelf-platform">${e(game.platform)}</p>
    ${label?.description ? `<span class="sr-only" role="img" aria-label="${e(label.description)}"></span>` : ''}
  </article>`;
}

function stepButton(direction, label) {
  return `<button type="button" class="shelf-step" data-step="${direction}" aria-label="${label} cartridge">
    <i aria-hidden="true"></i></button>`;
}

function recordIndex(games) {
  return `<section id="index" class="archive-sheet" aria-labelledby="index-heading" tabindex="-1">
    <div class="sheet-top"><h2 id="index-heading">Top ${games.length}</h2>
      <a class="sheet-close" href="./games/#shelf" data-dismiss aria-label="Close game index"><i aria-hidden="true"></i></a></div>
    <ol class="archive-list">${games.map((game, index) => `<li>
      <a class="index-row" data-load-game="${index}" href="${chapter('./', game)}">
        <span class="index-name"${titleLanguage(game)}>${e(shortTitle(game))}</span>
        <span class="index-platform">${e(game.platform)}</span>
      </a></li>`).join('')}</ol>
  </section>`;
}

export function renderCollection(games, labels, previousLinks, reels, { inTray = false, parked = false } = {}) {
  const shelfState = parked ? ' class="shelf-parked" hidden inert' : inTray ? ' hidden' : '';
  return `<main id="shelf-main" tabindex="-1" data-previous-links="${e(JSON.stringify(previousLinks))}"
      data-page-title="${e(shelfTitle)}" data-description="${e(shelfDescription)}"${shelfState}>
    <a class="skip-link" href="./games/#index" data-index-open>Skip to game index</a>
    <h1 class="sr-only">Savepoint, Bill’s ${games.length} favorite games</h1>
    <section id="shelf" class="shelf-run" style="--intervals:${games.length - 1};--loop-padding:${games.length * 6}" aria-label="Top ${games.length} cartridge shelf">
      <div class="shelf-stage">
        <div class="platter" data-platter>
          <div class="fallback-space" aria-hidden="true">${games.map(cartridge).join('')}</div>
          <canvas id="cartridge-scene" aria-hidden="true"></canvas>
          <span class="object-cursor" aria-hidden="true"></span>
        </div>
        <div class="caption-stack" data-shelf-ink>${games.map((game, index) => caption(game, index, labels[game.slug])).join('')}</div>
        <div class="shelf-foot" data-shelf-ink>
          <a class="shelf-signature" href="./" aria-label="Back to Savepoint"><span aria-hidden="true">←</span> Savepoint</a>
          <a class="upcoming-link" data-open-upcoming href="./upcoming/" aria-label="Open Upcoming tray">
            <span class="drawer-window" aria-hidden="true">
              ${renderUpcomingTray(reels, { base:'./', miniature:true })}
            </span>
            <span class="upcoming-caption"><i class="drawer-grip" aria-hidden="true"></i>Upcoming</span>
          </a>
          <div class="shelf-controls" role="group" aria-label="Cartridge controls">
            ${stepButton(-1, 'Previous')}
            <a class="index-trigger" href="./games/#index" data-index-open aria-controls="index" aria-haspopup="dialog" aria-label="Open game index" title="Open game index">
              <span data-current-count>01</span><span class="count-slash" aria-hidden="true">/</span><span>${pad(games.length)}</span>
            </a>
            ${stepButton(1, 'Next')}
          </div>
        </div>
      </div>
      ${games.map((game, index) => `<i class="shelf-anchor" id="shelf-${e(game.slug)}" style="--i:${index}" aria-hidden="true"></i>`).join('')}
    </section>
    ${recordIndex(games)}
    <p class="sr-only" role="status" data-announcement aria-live="polite"></p>
  </main>${renderUpcomingRoom(reels, inTray)}`;
}

export function renderShelf(games, labels, previousLinks, reels, { inTray = false } = {}) {
  return document({
    title: inTray ? trayTitle : shelfTitle,
    description: inTray ? trayDescription : shelfDescription,
    base: './',
    baseHref: '../',
    body: renderCollection(games, labels, previousLinks, reels, { inTray }),
    page: inTray ? 'collection-page upcoming-page' : 'collection-page',
    extraCss: 'collection',
    script: 'journal-home',
    preload: `${inTray ? '' : openingHead}<link rel="preload" as="image" href="${e(labelUrl(games[0]))}"><link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/fonts/instrument-serif.woff2">`,
  });
}
