import { e } from './shared.mjs';

// Old collection links used both a bare game slug and a prefixed fragment.
export function collectionAlias(heading, fallback, prefix, links) {
  const destinations = Object.fromEntries(Object.entries(links).flatMap(([slug, href]) => [
    [slug, '../' + href], [prefix + slug, '../' + href],
  ]));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(heading)} · Savepoint</title>
<link rel="canonical" href="${e(fallback)}">
<script>
  const sections = ${JSON.stringify(destinations).replaceAll('<','\\u003c')};
  const key = location.hash.slice(1);
  const target = new URL(Object.hasOwn(sections, key) ? sections[key] : ${JSON.stringify(fallback)}, location.href);
  target.search = location.search;
  location.replace(target.href);
</script>
<noscript><meta http-equiv="refresh" content="0;url=${e(fallback)}"></noscript>
</head><body><a href="${e(fallback)}">${e(heading)}</a></body></html>`;
}
