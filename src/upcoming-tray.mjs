import { e } from './shared.mjs';

export const reelAsset = (base, reel, name) => base + 'assets/reels/' + encodeURIComponent(reel.slug) + '/' + name;

function well(reel, base, miniature) {
  const cover = reelAsset(base, reel, reel.cover || 'poster.webp');
  const face = `<span class="tray-cartridge" aria-hidden="true"><span class="card-stock"><span class="card-front">
    <span class="card-label" data-cover="${e(reel.slug)}">
      <img src="${e(cover)}" width="576" height="720" alt="" draggable="false">
      <span class="cover-billing"><strong>${e(reel.title)}</strong>${reel.subtitle ? `<small>${e(reel.subtitle)}</small>` : ''}</span>
    </span><i class="grip-mark"></i></span></span></span>`;
  if (miniature) return `<span class="tray-well"><span class="tray-slot">${face}</span></span>`;
  return `<li class="tray-well"><a class="tray-slot" href="${e(base)}upcoming/#reel-${e(reel.slug)}" data-reel-open="${e(reel.slug)}"
    aria-label="Open ${e(reel.title)}" aria-haspopup="dialog">${face}</a></li>`;
}

export function renderUpcomingTray(reels, { base, miniature = false }) {
  const wells = reels.map(reel => well(reel, base, miniature)).join('');
  const columns = Math.min(4, reels.length);
  const shell = `class="game-tray${columns > 2 ? ' tray-expanded' : ''}" data-columns="${columns}" style="--slots:${columns}"`;
  if (miniature) return `<span class="tray-object" aria-hidden="true"><span ${shell}>${wells}</span></span>`;
  return `<div class="tray-object"><ol ${shell} aria-label="Upcoming games">${wells}</ol></div>`;
}
