export const e = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );

export const pad = (value) => String(value).padStart(2, '0');
export const scoreData = ({ soundtrack }) => soundtrack
  ? ` data-score="${e(soundtrack.url)}" data-gain-db="${soundtrack.gainDb}"` +
    (soundtrack.introDb === undefined ? '' : ` data-intro-db="${soundtrack.introDb}"`)
  : '';
export const art = (base, game, variant) => e(`${base}assets/media/${game.slug}-${variant}.webp`);
export const chapter = (base, game) => `${base}games/${encodeURIComponent(game.slug)}/`;

const palette = {
  tsushima: ['#a53726', '#efeee8', '63% 50%'],
  shadows: ['#a32b35', '#f2eae6', '54% 50%'],
  'phantom-blade': ['#286453', '#e6ece5', '51% 50%'],
  'resident-evil-4': ['#39546c', '#e7e9ec', '48% 50%'],
  'first-light': ['#83572a', '#f1ecdf', '53% 50%'],
  'kingdom-come': ['#79632d', '#eeece2', '53% 49%'],
  sekiro: ['#90432e', '#ede9e4', '56% 48%'],
  'expedition-33': ['#53546c', '#eee9e8', '50% 50%'],
  pragmata: ['#465c82', '#e9ebee', '53% 43%'],
  fmv: ['#963e57', '#f2e8e8', '52% 45%'],
};

export const colors = (game) => palette[game.slug] || ['#665746', '#efeee8', '50% 50%'];
const chapterStyles = ['chapter', 'chapter-capture', 'chapter-colophon', 'passage'];
const styles = {
  entrance: ['archive', 'entrance'],
  cinema: ['archive', 'cinema', 'ticket-motion', 'screening', 'reel', 'next-print'],
  collection: ['collection', 'tray', 'upcoming', ...chapterStyles],
  chapter: chapterStyles,
};

export function document({
  title,
  description,
  base,
  baseHref = '',
  body,
  page,
  extraCss = page,
  script = '',
  preload = '',
}) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${baseHref ? `<base href="${e(baseHref)}">` : ''}
<meta name="theme-color" content="#eeefed">
<style>@view-transition { navigation: auto; }</style>
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<link rel="icon" type="image/png" href="${base}assets/mark.png">
<link rel="preload" as="font" type="font/woff2" crossorigin href="${base}assets/fonts/manrope.woff2">
${preload}
<link rel="stylesheet" href="${base}assets/site.css">
${styles[extraCss].map(name => `<link rel="stylesheet" href="${base}assets/${name}.css">`).join('\n')}
</head><body class="${e(page)}">${body}
${script ? `<script type="module" src="${base}assets/${script}.js"></script>` : ''}
</body></html>`;
}
