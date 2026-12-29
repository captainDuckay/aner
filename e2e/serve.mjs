import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '../dist/aner/browser');
const types = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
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

createServer(({ url = '/' }, response) => {
  const path = normalize(new URL(url, 'http://localhost').pathname);
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  const isFound = existsSync(file) && statSync(file).isFile();
  const answer = isFound ? file : findNotFoundPage(dirname(path));
  response.writeHead(isFound ? 200 : 404, {
    'Content-Type': types[extname(answer)] ?? 'text/plain',
  });
  createReadStream(answer).pipe(response);
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1');
