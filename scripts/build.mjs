import {
  access,
  cp,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderCollection, renderShelf } from '../src/collection.mjs';
import { renderEntrance } from '../src/entrance.mjs';
import { renderCinema } from '../src/cinema.mjs';
import { studyClips } from '../src/film-reel.mjs';
import { reelShots } from '../src/upcoming.mjs';
import { collectionAlias } from '../src/collection-alias.mjs';
import { renderChapter } from '../src/chapter.mjs';
import { preparePersonal } from '../src/chapter-personal.mjs';
import { readCaptures } from '../src/captures.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (file) => JSON.parse(await readFile(join(root, file), 'utf8'));
const cinema = await readJson('content/cinema.json');
if (!cinema.length || new Set(cinema.map(item => item.slug)).size !== cinema.length) {
  throw new Error('Movies & Series needs at least one ticket and each slug must be unique.');
}
for (const item of cinema) {
  if (!/^[a-z0-9-]+$/.test(item.slug) || !['Movie','Series'].includes(item.kind) ||
      !/^#[0-9a-f]{6}$/i.test(item.paper) || !/^https:\/\//.test(item.source) ||
      !['title','year','format','by','cast','music','credit','note','alt'].every(key => item[key])) {
    throw new Error('Invalid ticket or incomplete credits for ' + item.slug);
  }
  if (!Array.isArray(item.frames) || item.frames.length !== 3 ||
      item.frames.some(frame => !frame.label || !frame.alt || typeof frame.video !== 'boolean')) {
    throw new Error('Expected three captioned frames for ' + item.slug);
  }
  const frames = item.frames.flatMap(({ video }, i) =>
    video ? [`-${i+1}.webp`, `-${i+1}.mp4`] : [`-${i+1}.webp`]);
  if (!Object.hasOwn(studyClips, item.slug)) throw new Error('Missing closing footage for ' + item.slug);
  for (const name of Object.keys(studyClips[item.slug])) {
    frames.push(`-${name}.webp`, `-${name}.mp4`);
  }
  await Promise.all(['.webp', '-scene.webp', '.mp4', ...frames].map(suffix =>
    access(join(root, 'public', 'assets', 'cinema', item.slug + suffix))));
}
const [journal, favorites, media, labels, credits, reels, soundtracks] = await Promise.all([
  readJson('content/journal.json'),
  readJson('content/favorites.json'),
  readJson('content/media.json'),
  readJson('content/label-art.json'),
  readJson('content/credits.json'),
  readJson('content/reels.json'),
  readJson('content/soundtracks.json'),
]);
const bySlug = new Map(journal.map(game => [game.slug, game]));
const featured = new Set(favorites);
if (bySlug.size !== journal.length || !favorites.length || featured.size !== favorites.length ||
    favorites.some(slug => !bySlug.has(slug))) {
  throw new Error('Each favorite must reference a distinct game in the journal.');
}
const topTen = favorites.map(slug => bySlug.get(slug));
const games = [...topTen, ...journal.filter(game => !featured.has(game.slug))];
for (const item of [...games, ...reels, ...cinema]) {
  const track = soundtracks[item.slug];
  if (!track) continue;
  const file = /^[\w-]+\.mp3$/.test(track.url);
  if (!track.title || !track.artist || !/^https:\/\//.test(track.source) ||
      (!file && !/^https:\/\//.test(track.url)) ||
      !Number.isFinite(track.gainDb) || track.gainDb > 0 ||
      (track.introDb !== undefined && (!Number.isFinite(track.introDb) || track.introDb > 0))) {
    throw new Error('Invalid soundtrack for ' + item.slug);
  }
  if (file) await access(join(root, 'public', 'assets', 'audio', track.url));
  item.soundtrack = track;
}
if (!reels.length || new Set(reels.map(reel => reel.slug)).size !== reels.length) throw new Error('The Upcoming tray needs unique game slugs.');
for (const reel of reels) {
  const shots = reelShots(reel);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(reel.slug) || !reel.title || !reel.credit ||
      !/^https?:\/\//.test(reel.source) || (reel.cover && !/^[\w-]+\.(webp|jpg|png|avif)$/.test(reel.cover)) ||
      !Array.isArray(shots) || !shots.length || shots.some(shot => !shot?.alt ||
        !/^[\w-]+\.mp4$/.test(shot.video) || !/^[\w-]+\.webp$/.test(shot.poster))) {
    throw new Error('Invalid Upcoming reel: ' + reel.slug);
  }
  const files = shots.flatMap(shot => [shot.video, shot.poster]);
  if (reel.cover) files.push(reel.cover);
  await Promise.all(files.map(file => access(join(root,'public','assets','reels',reel.slug,file))));
}
const captureFiles = new Set();
const films = {};
const variants = ['hero', '1', '2'];
for (const game of games) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game.slug) || !game.platform || !media[game.slug]) {
    throw new Error('Invalid slug, platform or media for ' + game.title);
  }
  const record = credits[game.slug];
  if (!record?.developer || !record.publisher || !record.source) {
    throw new Error('Missing production credits for ' + game.title);
  }
  let film;
  try {
    film = await readJson('content/films/' + game.slug + '.json');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (film) {
    if (!film.source || !film.credit || film.scenes?.length !== variants.length ||
        film.scenes.some((scene) => !scene.alt)) {
      throw new Error('Incomplete film credits or scene descriptions for ' + game.title);
    }
    await Promise.all(variants.flatMap((variant) => ['mp4', 'webp'].map((ext) =>
      access(join(root, 'public', 'assets', 'films', game.slug + '-' + variant + '.' + ext)),
    )));
    films[game.slug] = film;
  }
  const captureFolder = join(root, 'captures', game.slug);
  await mkdir(captureFolder, { recursive: true });
  const added = await readCaptures(captureFolder, game.slug);
  game.personal = [...(game.personal || []), ...added];
  for (const item of added) {
    for (const url of [item.src, item.poster, item.preview, item.previewPoster, item.captions].filter(Boolean)) {
      captureFiles.add(decodeURIComponent(url));
    }
  }
}
await access(join(root, 'public', 'assets', 'cartridge-scene.js'));
await Promise.all(
  games.map((game) => access(join(root, 'public', 'assets', 'labels', game.slug + '.webp'))),
);
await Promise.all(
  games.filter(game => !films[game.slug]).flatMap((game) =>
    variants.map((variant) =>
      access(join(root, 'public', 'assets', 'media', game.slug + '-' + variant + '.webp')),
    ),
  ),
);
const momentLinks = Object.fromEntries(games.map(game => {
  const { captures } = preparePersonal('./', game.personal);
  return [game.slug, 'games/' + game.slug + '/#' + (captures.length ? 'captures' : 'scene-2')];
}));
const reelLinks = Object.fromEntries(reels.map(reel => [reel.slug, 'upcoming/#reel-' + reel.slug]));
const previousLinks = { 'top-five': 'games/#shelf', 'honorable-mentions': 'games/#index', 'looking-forward': 'upcoming/' };
for (const [slug, href] of Object.entries(momentLinks)) previousLinks['moment-' + slug] = href;
for (const [slug, href] of Object.entries(reelLinks)) previousLinks['reel-' + slug] = href;
for (const game of games.slice(topTen.length)) previousLinks['shelf-' + game.slug] = 'games/' + game.slug + '/';
const chapterCollection = renderCollection(topTen, labels, previousLinks, reels, { parked: true });
const pages = [
  ['.', renderEntrance()],
  ['movies', renderCinema(cinema)],
  ['games', renderShelf(topTen, labels, previousLinks, reels)],
  ['upcoming', renderShelf(topTen, labels, previousLinks, reels, { inTray: true })],
  ['honorable-mentions', collectionAlias('Game shelf', '../games/#index', 'moment-', momentLinks)],
  ['looking-forward', collectionAlias('Upcoming', '../upcoming/', 'reel-', reelLinks)],
  ...games.map((game, index) => {
    const onShelf = index < topTen.length;
    const html = renderChapter(
      game, index, onShelf ? topTen : games, media, credits[game.slug], films,
      onShelf, onShelf ? chapterCollection : '',
    );
    return [join('games', game.slug), html];
  }),
];
const output = join(root, 'dist');
const scratch = await mkdtemp(join(root, '.savepoint-build-'));
const ready = join(scratch, 'ready');
const previous = join(scratch, 'previous');
try {
  await cp(join(root, 'public'), ready, { recursive: true });
  await Promise.all(
    [...captureFiles].map(async (file) => {
      await mkdir(dirname(join(ready, file)), { recursive: true });
      await copyFile(join(root, file), join(ready, file));
    }),
  );
  await Promise.all(
    pages.map(async ([route, html]) => {
      const directory = join(ready, route);
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, 'index.html'), html);
    }),
  );
  let backedUp = false;
  try {
    await rename(output, previous);
    backedUp = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(ready, output);
  } catch (error) {
    if (backedUp) await rename(previous, output);
    throw error;
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
console.log('Built Savepoint with ' + cinema.length + ' tickets, the ' + topTen.length + '-game shelf, Upcoming tray and ' + games.length + ' game chapters.');
