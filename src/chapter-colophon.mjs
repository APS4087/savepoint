import { e } from './shared.mjs';

function creditRow(label, value, source) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const name = e(value.trim());
  const credit = /^https?:\/\//i.test(source || '') ? `<a href="${e(source)}">${name}</a>` : name;
  return `<div><dt>${label}</dt><dd>${credit}</dd></div>`;
}

function storyNotes(game) {
  const paragraphs = [game.intro, ...(game.story || [])].filter(Boolean);
  if (!paragraphs.length && !game.setting) return '';
  const setting = game.setting
    ? `<dl class="ch-setting"><div><dt>Setting</dt><dd>${e(game.setting)}</dd></div></dl>`
    : '';
  return `<section class="ch-notes" aria-labelledby="story-notes-label">
    <p class="ch-notes-label" id="story-notes-label">Story notes</p>
    <div class="ch-written">
      ${game.storyTitle ? `<h2>${e(game.storyTitle)}</h2>` : ''}
      ${paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`).join('')}
      ${setting}
    </div>
  </section>`;
}

export function renderColophon({
  game,
  note,
  notes = [],
  hasCaptureSheet = false,
  credits,
  mediaSource,
  publisherCredit,
  film,
}) {
  const { developer, publisher, release, direction, music, source, talentSource } = credits || {};
  const primarySource = source || game.source;
  const rows = [
    creditRow('Played on', game.platform),
    creditRow('Developer', developer || game.studio, release ? '' : primarySource),
    creditRow('Publisher', publisher),
    creditRow('Platform release', release, primarySource),
    creditRow('Direction', direction, talentSource),
    creditRow('Music', music, talentSource),
    game.soundtrack ? creditRow('Track preview', game.soundtrack.title + ' · ' + game.soundtrack.artist, game.soundtrack.source) : '',
    film ? creditRow('Footage', film.credit, film.source) : creditRow('Images', publisherCredit, mediaSource),
  ].join('');
  const personalNotes = notes.length
    ? `<section class="ch-personal-notes"${hasCaptureSheet ? '' : ' id="captures" tabindex="-1"'} aria-labelledby="personal-notes-title">
         <h2 id="personal-notes-title">Bill’s notes</h2>
         ${notes.map((text) => `<div class="ch-personal-note"><p>${e(text)}</p></div>`).join('')}
       </section>`
    : '';
  return `<div class="ch-colophon">
    <div class="ch-colophon-story" id="story" tabindex="-1">
      <p class="ch-line">${e(note)}</p>
      ${personalNotes}
      ${storyNotes(game)}
    </div>
    <section class="ch-colophon-credits" id="credits" aria-labelledby="credits-title">
      <h2 id="credits-title">Credits</h2>
      <dl class="ch-credit-list" id="play-log">${rows}</dl>
    </section>
  </div>`;
}
