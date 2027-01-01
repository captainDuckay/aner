import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '../dist/aner/browser');
const types = {
  '.avif': 'image/avif',
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const findNotFoundPage = (path) => {
  const page = join(path, '404.html');
  return path === '/' || existsSync(join(root, page))
    ? join(root, page)
    : findNotFoundPage(dirname(path));
};

const redirects = readFileSync(join(root, '_redirects'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => line.split(' '))
  .map(([from, to]) => ({ from: new RegExp(`^${from.replace('*', '(.*)')}$`), to }));

const toPattern = (path) =>
  new RegExp(`^${path.replace(/[.*]/g, (sign) => (sign === '*' ? '.*' : '\\.'))}$`);

// The headers of the real site, because some change what the browser does, such as loading a page
// before anyone has clicked.
const headerRules = readFileSync(join(root, '_headers'), 'utf8')
  .split(/\n\s*\n/)
  .map((block) => block.trim().split('\n'))
  .map(([path, ...lines]) => ({
    pattern: toPattern(path),
    headers: Object.fromEntries(lines.map((line) => line.trim().split(/:\s+(.*)/, 2))),
  }));

const headersFor = (path) =>
  Object.assign(
    {},
    ...headerRules.filter(({ pattern }) => pattern.test(path)).map(({ headers }) => headers),
  );

createServer(({ url = '/' }, response) => {
  const path = normalize(new URL(url, 'http://localhost').pathname);
  const redirect = redirects.find(({ from }) => from.test(path));
  if (redirect) {
    const [, rest] = redirect.from.exec(path);
    response.writeHead(301, { Location: redirect.to.replace(':splat', rest) }).end();
    return;
  }
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  const isFound = existsSync(file) && statSync(file).isFile();
  const answer = isFound ? file : findNotFoundPage(dirname(path));
  response.writeHead(isFound ? 200 : 404, {
    'Content-Type': types[extname(answer)] ?? 'text/plain',
    ...headersFor(path),
  });
  createReadStream(answer).pipe(response);
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1');
