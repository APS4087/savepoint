import { e, scoreData } from './shared.mjs';
import { reelAsset, renderUpcomingTray } from './upcoming-tray.mjs';

export const trayTitle = 'Upcoming · Savepoint';
export const trayDescription = 'A tray of the games Bill is looking forward to.';

export function reelShots(reel) {
  return reel.shots ?? [{ video:'reel.mp4', poster:'poster.webp', alt:reel.description }];
}

function panel(reel, shot, index) {
  const poster = e(reelAsset('./', reel, shot.poster));
  const video = e(reelAsset('./', reel, shot.video));
  return `<div class="${index === 0 ? 'reel-frame' : 'reel-detail'}">
    <div class="reel-film" role="img" aria-label="${e(shot.alt)}">
      <img class="reel-poster" src="${poster}" alt="" loading="lazy" decoding="async">
      <video data-src="${video}" autoplay loop muted playsinline preload="none"
        disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"></video>
    </div>
  </div>`;
}

function viewer(reel) {
  const slug = e(reel.slug);
  const shots = reelShots(reel);
  return `<div class="reel-target" id="reel-${slug}">
    <dialog open class="tray-moment" data-reel-dialog="${slug}"${scoreData(reel)} aria-labelledby="reel-title-${slug}">
      <div class="moment-content">
        <a class="moment-back" href="./upcoming/#upcoming-tray" data-close-reel><span aria-hidden="true">‹</span> Back to tray</a>
        <div class="moment-spread">
          <header class="moment-caption">
            <h2 id="reel-title-${slug}">${e(reel.title)}</h2>
            ${reel.subtitle ? `<p class="moment-subtitle">${e(reel.subtitle)}</p>` : ''}
          </header>
          <div class="moment-print" data-shots="${shots.length}">${shots.map((shot, index) => panel(reel, shot, index)).join('')}</div>
          <footer class="moment-credit">
            ${reel.soundtrack && reel.soundtrack.source !== reel.source ? `<a class="reel-source" href="${e(reel.soundtrack.source)}" target="_blank" rel="noopener">${e(reel.soundtrack.title)}<span aria-hidden="true">↗</span></a>` : ''}
            <a class="reel-source" href="${e(reel.source)}" target="_blank" rel="noopener"
            aria-label="${e(reel.credit)} — official site for ${e(reel.title)}">${e(reel.credit)}<span aria-hidden="true">↗</span></a></footer>
        </div>
      </div>
    </dialog>
  </div>`;
}

export function renderUpcomingRoom(reels, visible) {
  return `<main class="upcoming-room" id="upcoming-tray" aria-labelledby="upcoming-title" tabindex="-1"
      data-page-title="${e(trayTitle)}" data-description="${e(trayDescription)}"${visible ? '' : ' hidden'}>
    <header class="tray-heading"><h1 id="upcoming-title">Upcoming</h1>
      <a class="tray-back" href="./games/"><span aria-hidden="true">‹</span> Back to shelf</a></header>
    <div class="tray-table">${renderUpcomingTray(reels, { base:'./' })}</div>
    ${reels.map(viewer).join('')}
  </main>`;
}
