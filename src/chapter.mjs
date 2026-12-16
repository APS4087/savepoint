import { art, chapter, colors, document, e, scoreData } from './shared.mjs';
import { renderColophon } from './chapter-colophon.mjs';
import { groupCaptures, preparePersonal, renderCaptureSheets, sharedAuthor } from './chapter-personal.mjs';

const sceneVariants = ['hero', '1', '2'];

function scenePoster(base, game, variant, film) {
  return film ? e(`${base}assets/films/${game.slug}-${variant}.webp`) : art(base, game, variant);
}

function renderReel(base, game, assets, film, title, isChinese, captureGroups) {
  const backdropVariant = sceneVariants.includes(film?.captureBackdrop) ? film.captureBackdrop : sceneVariants.at(-1);
  let backdrop;
  const scenes = sceneVariants.map((variant, index) => {
    const opening = index === 0;
    const scene = film?.scenes[index];
    const poster = scenePoster(base, game, variant, film);
    const movie = scene ? e(`${base}assets/films/${game.slug}-${variant}.mp4`) : '';
    const alt = scene?.alt || assets.alts?.[variant] || `Publisher still from ${game.title}`;
    const focus = scene?.position || (opening ? assets.position || colors(game)[2] : '50% 50%');
    const portrait = scene ? scene.portrait || focus : assets.sceneFocus?.[variant] || focus;
    const behindCaptures = captureGroups.length > 0 && variant === backdropVariant;
    if (behindCaptures) backdrop = { poster, focus, portrait };
    const caption = opening
      ? `<figcaption class="ch-caption"><h1 class="ch-title" id="chapter-title"${isChinese ? ' lang="zh-Hans"' : ''}>${title}</h1></figcaption>`
      : '';
    return `<div class="ch-sheet" id="scene-${index + 1}"${behindCaptures ? ' data-capture-backdrop' : ''} style="--photo-focus:${e(focus)};--phone-focus:${e(portrait)}">
      <figure ${opening ? 'id="world" class="ch-photo ch-world"' : 'class="ch-photo ch-still"'}>
        <div class="ch-frame"><img${opening ? ' class="ch-cover-art" fetchpriority="high"' : ' decoding="async" fetchpriority="low"'} src="${poster}" alt="${e(alt)}" width="1920" height="1080" draggable="false">
          ${movie ? `<video class="ch-footage" data-video="${movie}" muted playsinline loop preload="none" disablepictureinpicture disableremoteplayback aria-hidden="true" tabindex="-1"></video>` : ''}</div>
        ${caption}
      </figure>
    </div>`;
  }).join('');
  return scenes + renderCaptureSheets(captureGroups, backdrop, film?.captureLayout);
}

export function renderChapter(game, index, games, media, credits, films = {}, onShelf = true, collection = '') {
  const base = collection ? './' : '../../';
  const self = collection ? chapter(base, game) : '';
  const assets = media?.[game.slug] || media || {};
  const film = films[game.slug];
  const cover = scenePoster(base, game, 'hero', film);
  const isChinese = /[\u3400-\u9fff]/u.test(game.title);
  const plainTitle = game.lines.join(isChinese ? '' : ' ');
  const titleSize = isChinese ? 7.5 : Math.min(10, 188 / [...plainTitle].length);
  const title = game.lines
    .map((line, i) => (i && !isChinese ? `<em>${e(line)}</em>` : `<span>${e(line)}</span>`))
    .join(isChinese ? '' : ' ');
  const note = game.lede || game.intro.match(/^.*?[.!?](?:\s|$)/u)?.[0].trim() || game.intro;
  const nextGame = games[(index + 1) % games.length];
  const backTo = base + 'games/' + (onShelf ? '#shelf-' + game.slug : '');
  const nextFilm = films[nextGame.slug];
  const { captures, notes } = preparePersonal(base, game.personal);
  const captureGroups = groupCaptures(captures);
  const hasCaptureSheet = captures.length > 0;
  const sceneCount = sceneVariants.length + captureGroups.length;
  const skipTo = hasCaptureSheet || notes.length ? '#captures' : '#story';
  const author = sharedAuthor(captures);
  const personalDestination = captures.length === 1
    ? (captures[0].type === 'video' ? 'recording' : 'photograph')
    : 'captures';
  const skipLabel = hasCaptureSheet
    ? `Skip to ${author ? author + '’s ' : ''}${personalDestination}`
    : notes.length ? 'Skip to Bill’s notes' : 'Skip to notes and credits';
  const publisherCredit = credits?.imagery || assets.credit || game.studio;
  const mediaSource = assets.source || game.source;
  const body = `<main id="main" class="ch-main" data-slug="${e(game.slug)}"${scoreData(game)} aria-labelledby="chapter-title" tabindex="-1"
    style="--ch-title-size:${titleSize.toFixed(2)}vw">
    <a class="skip-link" href="${e(self + skipTo)}">${e(skipLabel)}</a>
    <div class="ch-topline"><a class="ch-return" href="${e(backTo)}"><span aria-hidden="true">←</span> Shelf</a></div>
    <section id="stills" class="ch-cover" aria-label="${hasCaptureSheet ? 'Game scenes and captures' : 'Game scenes'}">
      <div class="ch-hud">
        <p class="ch-progress">
          <span class="ch-counter"><span class="sr-only">Scene </span><b data-scene-count>01</b><i aria-hidden="true">/</i><span class="sr-only"> of </span>${String(sceneCount).padStart(2, '0')}</span>
          <span aria-hidden="true" class="ch-down"></span>
        </p>
      </div>
      ${renderReel(base, game, assets, film, title, isChinese, captureGroups)}
    </section>
    <div class="ch-paper-margin" aria-hidden="true"></div>
    ${renderColophon({ game, note, notes, hasCaptureSheet, credits, mediaSource, publisherCredit, film })}
    <footer class="ch-footer">
      <a class="ch-next" href="${e(chapter(base, nextGame))}" data-next-slug="${e(nextGame.slug)}"${scoreData(nextGame)}>
        <img class="ch-next-preview" src="${scenePoster(base, nextGame, 'hero', nextFilm)}" width="192" height="108"
          style="object-position:${e(nextFilm?.scenes[0].position || media?.[nextGame.slug]?.position || colors(nextGame)[2])}" alt="" loading="lazy" decoding="async">
        <span class="ch-next-copy"><span>Next game</span><strong${nextGame.slug === 'fmv' ? ' lang="zh-Hans"' : ''}>${e(nextGame.title)}</strong></span>
      </a>
    </footer>
  </main>`;
  return document({
    title: `${game.title} · Savepoint`,
    description: note,
    base,
    baseHref: collection ? '../../' : '',
    body: collection + body,
    page: 'chapter-page',
    extraCss: collection ? 'collection' : 'chapter',
    script: collection ? 'journal-home' : 'reader',
    preload: `<link rel="preload" as="image" href="${cover}" fetchpriority="high">`,
  });
}
