// A build served the way GitHub Pages serves the live game, so a load timed
// here is a load timed there: HTTP/2 over TLS (a phone fetches every file down
// one connection, where a plain local server's HTTP/1.1 holds Chromium to six
// at a time whatever the game asks for), gzip on text, `Cache-Control:
// max-age=600` and an ETag on everything, under the Pages subpath.
//
//   npm run build
//   node tools/playtest/pagesLikeServer.mjs [dist] [--port=4443] [--certs=<dir>]
//
// The certificate is a throwaway self-signed one (made with `openssl` into
// --certs, default the system temp folder), so a browser driven against it
// must ignore certificate errors: `phoneLoad.mjs` asks CDP to.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';
import { lowerOwnPriority } from '../lowPriority.mjs';

const BASE = '/escape-from-pallet-town-web/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.md': 'text/markdown; charset=utf-8',
  '.wasm': 'application/wasm',
};

/** What GitHub Pages compresses: text, never an image or a font that is already packed. */
const COMPRESSED = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.md', '.ttf']);

function option(name, fallback) {
  const found = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
}

function certificate(dir) {
  mkdirSync(dir, { recursive: true });
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  if (!existsSync(key) || !existsSync(cert)) {
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30',
      '-subj', '/CN=localhost', '-keyout', key, '-out', cert,
    ], { stdio: 'ignore' });
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

lowerOwnPriority();
const root = process.argv.find((arg, index) => index > 1 && !arg.startsWith('--')) ?? 'dist';
const port = Number(option('port', '4443'));
const server = createSecureServer({ ...certificate(option('certs', join(tmpdir(), 'eptw-pages-like-certs'))), allowHTTP1: true });

server.on('request', (request, response) => {
  const url = new URL(request.url, 'https://localhost');
  if (!url.pathname.startsWith(BASE)) {
    response.writeHead(404).end();
    return;
  }
  let path = normalize(join(root, decodeURIComponent(url.pathname.slice(BASE.length))));
  if (!path.startsWith(normalize(root))) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(path) && statSync(path).isDirectory()) {
    path = join(path, 'index.html');
  }
  if (!existsSync(path)) {
    response.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end('not found');
    return;
  }
  const stat = statSync(path);
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers = {
    'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
    'cache-control': 'max-age=600',
    etag,
    'access-control-allow-origin': '*',
  };
  if (request.headers['if-none-match'] === etag) {
    response.writeHead(304, headers).end();
    return;
  }
  const gzip = COMPRESSED.has(extname(path)) && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
  if (gzip) {
    response.writeHead(200, { ...headers, 'content-encoding': 'gzip', vary: 'Accept-Encoding' });
    createReadStream(path).pipe(createGzip()).pipe(response);
  } else {
    response.writeHead(200, { ...headers, 'content-length': stat.size });
    createReadStream(path).pipe(response);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`https://localhost:${port}${BASE}`);
});
