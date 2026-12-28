import { createHash } from 'node:crypto';
import { globSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const site = join(import.meta.dirname, '../dist/aner/browser');
const treeSource = 'src/app/workspace/workspace.routes.ts';
const frontPage = 'index.html';
const notFoundPage = '404.html';

const [mainFont] = globSync('media/familjen-grotesk-latin-wght-normal-*.woff2', { cwd: site });

interface OutputFile {
  readonly entryPoint?: string;
  readonly imports: readonly { readonly path: string; readonly kind: string }[];
}

const { outputs } = JSON.parse(readFileSync(join(site, '../browser-stats.json'), 'utf8')) as {
  readonly outputs: Readonly<Record<string, OutputFile>>;
};

const listTreeFiles = (): readonly string[] => {
  const files = Object.keys(outputs).filter((file) => outputs[file].entryPoint === treeSource);
  for (const file of files) {
    for (const { path, kind } of outputs[file]?.imports ?? []) {
      if (kind === 'import-statement' && !files.includes(path)) files.push(path);
    }
  }
  return files.filter((file) => outputs[file]?.entryPoint !== 'src/main.ts');
};

const namePreloads = (html: string): string =>
  html.replace('/* tree files */', () => JSON.stringify(listTreeFiles()).slice(1, -1));

const inlineStyles = (html: string): string =>
  html.replace(
    /<link rel="stylesheet" href="([^"]+)">/g,
    (_, file: string) =>
      `<link rel="preload" href="${mainFont}" as="font" type="font/woff2" crossorigin>` +
      `<style>${readFileSync(join(site, file), 'utf8').trim()}</style>`,
  );

const hashOf = (script: string): string =>
  `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

const allowInlineScripts = (html: string): string => {
  const scripts = html.matchAll(/<script(?: type="text\/javascript"[^>]*)?>(.*?)<\/script>/gs);
  const hashes = [...scripts].map(([, script = '']) => hashOf(script));
  return html.replace("script-src 'self'", ["script-src 'self'", ...hashes].join(' '));
};

const removeScripts = (html: string): string =>
  html
    .replace(/\s*<script.*?<\/script>/gs, '')
    .replace(/<link rel="modulepreload"[^>]*>/g, '')
    .replace(/ (?:ngh|jsaction|ng-version|ng-server-context)="[^"]*"/g, '')
    .replace("script-src 'self'", "script-src 'none'");

const linkFrom = (page: string, html: string): string => {
  const root = relative(dirname(page), '.') || '.';
  return html.replace('<base href="/">', `<base href="${root}/">`);
};

const finish = (page: string, html: string): string => {
  const styled = inlineStyles(html);
  if (page === frontPage) return linkFrom(page, allowInlineScripts(namePreloads(styled)));
  if (page === notFoundPage) return removeScripts(styled);
  return linkFrom(page, removeScripts(styled));
};

renameSync(join(site, '404/index.html'), join(site, notFoundPage));
rmSync(join(site, '404'), { recursive: true });
rmSync(join(site, 'index.csr.html'));

const pages = globSync('**/*.html', { cwd: site });
for (const page of pages) {
  const file = join(site, page);
  writeFileSync(file, finish(page, readFileSync(file, 'utf8')));
}

const savedForOffline = [
  'main-*.js',
  'chunk-*.js',
  'media/*',
  'examples/*',
  'icon.svg',
  'manifest.webmanifest',
];

const offlineFiles = globSync(savedForOffline, { cwd: site }).sort();
const version = createHash('sha256');
for (const file of [frontPage, ...offlineFiles]) version.update(readFileSync(join(site, file)));

writeFileSync(
  join(site, 'offline.js'),
  readFileSync(join(import.meta.dirname, '../src/offline.js'), 'utf8')
    .replace('/* version */', version.digest('hex').slice(0, 12))
    .replace('/* files */', () => ['./', ...offlineFiles].map((file) => `'${file}'`).join(', ')),
);

const addresses = pages
  .map((page) =>
    /<link rel="canonical" href="([^"]+)">/.exec(readFileSync(join(site, page), 'utf8')),
  )
  .flatMap((match) => match?.[1] ?? [])
  .sort();

writeFileSync(
  join(site, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...addresses.map((address) => `  <url><loc>${address}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n'),
);
