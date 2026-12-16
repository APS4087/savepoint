import { createServer } from 'node:http';
import { createReadStream, watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt',
};
const port = Number(process.env.PORT || 4177);
const server = createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const url = new URL(req.url, 'http://localhost');
    let path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) {
      res.writeHead(403).end();
      return;
    }
    let info = await stat(path);
    if (info.isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        res.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
        return;
      }
      path = resolve(path, 'index.html');
      info = await stat(path);
    }
    const headers = {
      'Content-Type': types[extname(path).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
    };
    let start = 0;
    let end = info.size - 1;
    let status = 200;
    if (req.headers.range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if (
        !match ||
        Number(match[1]) >= info.size ||
        (match[2] && Number(match[2]) < Number(match[1]))
      ) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end();
        return;
      }
      start = Number(match[1]);
      end = Math.min(end, match[2] ? Number(match[2]) : end);
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
      status = 206;
    }
    headers['Content-Length'] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || !info.size) res.end();
    else
      createReadStream(path, { start, end })
        .on('error', () => res.destroy())
        .pipe(res);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Page not found.');
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log('Savepoint is ready at http://127.0.0.1:' + server.address().port + '/');
  let timer;
  let building = false;
  let pending = false;
  function rebuild() {
    if (building) {
      pending = true;
      return;
    }
    building = true;
    const child = spawn(process.execPath, [fileURLToPath(new URL('build.mjs', import.meta.url))], {
      stdio: 'inherit',
    });
    child.once('close', () => {
      building = false;
      if (pending) {
        pending = false;
        rebuild();
      }
    });
  }
  for (const directory of ['captures', 'content', 'public', 'src']) {
    watch(new URL('../' + directory + '/', import.meta.url), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 350);
    });
  }
});
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
