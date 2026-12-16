import { document } from './shared.mjs';
import { ticketPrint, ticketStack } from './ticket-stock.mjs';

// The original game shelf lived at the site root. Follow its bookmarks before paint.
const bookmarks = `<script>
  function routeBookmark() {
    if (/^#(?:shelf(?:-.+)?|index|about|moment-.+|reel-.+|top-five|honorable-mentions|looking-forward)$/.test(location.hash)) {
      location.replace('./games/' + location.search + location.hash);
    }
  }
  routeBookmark();
  addEventListener('hashchange', routeBookmark);
</script>`;

const mark = `<svg width="36" height="35" viewBox="0 0 36 35" fill="currentColor" aria-hidden="true">
  <path d="M1 9 17.9 1 35 9 18 17 1 9Zm0 8.4 6.1-2.9L18 19.6l10.9-5.1 6.1 2.9-17 8-17-8Zm0 8.4 6.1-2.9L18 28l10.9-5.1 6.1 2.9-17 8-17-8Z"/>
</svg>`;

const arrow = `<svg class="enter-arrow" viewBox="0 0 20 20" aria-hidden="true">
  <path d="M2.6 17.4 17 3M3.6 3H17v13.4" fill="none" stroke="currentColor" stroke-width="1.6"/>
</svg>`;

export function renderEntrance() {
  return document({
    page:'entrance', base:'./', script:'entrance', title:'Savepoint — Bill’s personal archive',
    description:'An archive of the games, movies and series that stayed with Bill.',
    preload: bookmarks + `<link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/fonts/instrument-serif.woff2">
      <link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/fonts/barlow-condensed.woff2">`,
    body: `<main class="lobby">
      <h1 class="brand">${mark}Savepoint</h1>
      ${ticketPrint()}
      <div class="collections" aria-label="Collections">
        <a href="./games/" class="collection games">
          <span class="display" aria-hidden="true"><img src="./assets/objects/handheld.webp" width="1009" height="1558" fetchpriority="high" alt="" draggable="false"></span>
          <span class="label">Games${arrow}</span>
        </a>
        <a href="./movies/" class="collection movies">
          <span class="display" aria-hidden="true">${ticketStack()}</span>
          <span class="label">Movies <em>&amp;</em> Series${arrow}</span>
        </a>
        <div class="collection music">
          <span class="display" aria-hidden="true"><img src="./assets/objects/record.webp" width="1252" height="1253" alt="" draggable="false"></span>
          <span class="label">Music<span class="soon" aria-label="Coming soon">Soon</span></span>
        </div>
      </div>
      <footer class="lobby-foot">
        <p>A personal archive by <em>Bill</em></p>
        <div class="keys" aria-hidden="true"><span><kbd>←</kbd><kbd>→</kbd> Navigate</span><span><kbd>↵</kbd> Open</span></div>
      </footer>
    </main>`,
  });
}
