import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const types = new Map([
  ['.png', 'photo'],
  ['.jpg', 'photo'],
  ['.jpeg', 'photo'],
  ['.webp', 'photo'],
  ['.avif', 'photo'],
  ['.mp4', 'video'],
  ['.m4v', 'video'],
  ['.mov', 'video'],
  ['.webm', 'video'],
]);

export async function readCaptures(directory, slug) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const byName = new Set(files);
  const asset = (name) => 'captures/' + encodeURIComponent(slug) + '/' + encodeURIComponent(name);
  const read = async (name) => (await readFile(join(directory, name), 'utf8')).trim();
  const items = [];
  if (byName.has('note.txt')) {
    const text = await read('note.txt');
    if (text) items.push({ type: 'note', text });
  }
  for (const name of files) {
    const ext = extname(name);
    const type = types.get(ext.toLowerCase());
    if (!type || name.startsWith('.') || /\.(?:poster\.webp|preview\.(?:mp4|webp))$/i.test(name)) continue;
    const stem = name.slice(0, -ext.length);
    const metadata = byName.has(stem + '.json') ? JSON.parse(await read(stem + '.json')) : {};
    const caption = byName.has(stem + '.txt') && stem !== 'note' ? await read(stem + '.txt') : metadata.caption || '';
    const label = stem.replace(/^\d+[-_ ]+(?=[a-z])/i, '').replace(/[-_]/g, ' ');
    const item = { type, src: asset(name), caption, alt: metadata.alt || caption || label, author: metadata.author };
    if (byName.has(stem + '.preview.webp')) item.previewPoster = asset(stem + '.preview.webp');
    if (byName.has(stem + '.preview.mp4')) item.preview = asset(stem + '.preview.mp4');
    if (type === 'video') {
      if (byName.has(stem + '.vtt')) item.captions = asset(stem + '.vtt');
      if (byName.has(stem + '.poster.webp')) item.poster = asset(stem + '.poster.webp');
    }
    items.push(item);
  }
  return items;
}
