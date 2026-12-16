import { e } from './shared.mjs';

function mediaPath(base, path) {
  if (typeof path !== 'string' || !path.trim()) return '';
  const value = path.trim();
  if (/^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value)) return value;
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(value)) return '';
  return base + value;
}

function captionTracks(base, captions) {
  if (!captions) return [];
  const tracks = Array.isArray(captions) ? captions : [captions];
  return tracks.flatMap((value) => {
    const track = typeof value === 'string' ? { src: value } : value;
    const src = mediaPath(base, track?.src);
    return src ? [{ src, label: track.label || 'English', srclang: track.srclang || 'en' }] : [];
  });
}

export function preparePersonal(base, items) {
  const captures = [];
  const notes = [];
  for (const item of items || []) {
    if (item?.type === 'note' && typeof item.text === 'string' && item.text.trim()) {
      notes.push(item.text);
      continue;
    }
    if (item?.type !== 'photo' && item?.type !== 'video') continue;
    const href = mediaPath(base, item.src);
    if (!href) continue;
    const poster = mediaPath(base, item.poster);
    const caption = typeof item.caption === 'string' ? item.caption.trim() : '';
    const alt = typeof item.alt === 'string' ? item.alt.trim() : '';
    captures.push({
      type: item.type,
      author: (typeof item.author === 'string' && item.author.trim()) || 'Bill',
      href,
      caption,
      alt: alt || caption,
      poster,
      still: mediaPath(base, item.previewPoster) || poster || (item.type === 'photo' ? href : ''),
      preview: mediaPath(base, item.preview),
      tracks: item.type === 'video' ? captionTracks(base, item.captions) : [],
    });
  }
  return { captures, notes };
}

export function sharedAuthor(items) {
  const author = items[0]?.author;
  return items.every(item => item.author === author) ? author : null;
}

export function groupCaptures(captures) {
  const groups = [];
  for (let start = 0; start < captures.length;) {
    // Four prints read as two pairs. Keep a single frame for a solo chapter.
    const size = captures.length - start === 4 ? 2 : 3;
    groups.push(captures.slice(start, start + size));
    start += size;
  }
  return groups;
}

function captureMedia(item) {
  // Timed captions belong to the full recording, which can start before the excerpt.
  const src = item.tracks.length ? item.href : item.preview || (item.type === 'video' ? item.href : '');
  const poster = (item.tracks.length && item.poster) || item.still;
  const still = poster
    ? `<img src="${e(poster)}" alt="${e(item.alt)}" loading="lazy" decoding="async" draggable="false">`
    : `<video class="ch-capture-still" src="${e(src.includes('#') ? src : src + '#t=0.001')}" muted playsinline preload="metadata" disablepictureinpicture disableremoteplayback role="img" aria-label="${e(item.alt || 'Frame from a personal recording')}" tabindex="-1"></video>`;
  if (!src) return still;
  const tracks = item.tracks.map((track, index) =>
    `<track kind="captions" src="${e(track.src)}" label="${e(track.label)}" srclang="${e(track.srclang)}"${index === 0 ? ' default' : ''}>`,
  ).join('');
  return still + `<video class="ch-footage" data-video="${e(src)}" muted playsinline loop preload="none" disablepictureinpicture disableremoteplayback aria-hidden="true" tabindex="-1">${tracks}</video>`;
}

function soloCapture(item) {
  return `<figure class="ch-capture-figure">
    <span class="ch-capture-media">${captureMedia(item)}</span>
    <figcaption class="ch-capture-caption">
      <span class="ch-capture-byline">Captured by ${e(item.author)}</span>
      ${item.caption ? `<span class="ch-capture-title">${e(item.caption)}</span>` : ''}
    </figcaption>
  </figure>`;
}

function contactSheet(items, offset, total, layout, author) {
  const videos = items.filter(item => item.type === 'video').length;
  const photos = items.length - videos;
  const inventory = [
    videos && `${videos} ${videos === 1 ? 'clip' : 'clips'}`,
    photos && `${photos} ${photos === 1 ? 'photo' : 'photos'}`,
  ].filter(Boolean).join(' · ');
  const description = total === items.length ? inventory : `Captures ${offset + 1}–${offset + items.length} of ${total}`;
  const heading = author ? `Captured <em>by ${e(author)}</em>` : 'Shared <em>captures</em>';
  const prints = items.map(item => {
    const caption = item.caption || item.alt || (item.type === 'video' ? 'Recording' : 'Photograph');
    return `<figure class="ch-contact-print">
      <span class="ch-contact-image">${captureMedia(item)}</span>
      <figcaption class="ch-contact-caption"><span>${e(author ? caption : item.author + ' · ' + caption)}</span></figcaption>
    </figure>`;
  }).join('');
  const widePair = items.length === 2 && layout === 'wide-pair';
  return `<div class="ch-contact" data-prints="${items.length}"${widePair ? ' data-layout="wide-pair"' : ''}>
    <header class="ch-contact-heading"><h2>${heading}</h2><p>${e(description)}</p></header>
    ${prints}
  </div>`;
}

export function renderCaptureSheets(groups, backdrop, layout) {
  const total = groups.reduce((count, group) => count + group.length, 0);
  let offset = 0;
  return groups.map((items, index) => {
    const id = index ? 'captures-' + (index + 1) : 'captures';
    const author = sharedAuthor(items);
    const contents = items.length === 1 ? soloCapture(items[0]) : contactSheet(items, offset, total, layout, author);
    offset += items.length;
    return `<div class="ch-sheet ch-capture" id="${id}" tabindex="-1" style="--photo-focus:${e(backdrop.focus)};--phone-focus:${e(backdrop.portrait)}">
      <div class="ch-photo" role="group" aria-label="${author ? e(author) + '’s captures' : 'Shared captures'}">
        <div class="ch-frame ch-capture-frame">
          <div class="ch-capture-backdrop" aria-hidden="true"><img src="${backdrop.poster}" alt="" width="1920" height="1080" loading="lazy" decoding="async"></div>
          ${contents}
        </div>
      </div>
    </div>`;
  }).join('');
}
