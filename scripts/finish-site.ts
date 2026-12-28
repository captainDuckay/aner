import { createHash } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const site = join(import.meta.dirname, '../dist/aner/browser');

const hashOf = (script: string): string =>
  `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

const inlineStyles = (html: string): string =>
  html.replace(
    /<link rel="stylesheet" href="([^"]+)">/g,
    (_, file: string) => `<style>${readFileSync(join(site, file), 'utf8').trim()}</style>`,
  );

const allowInlineScripts = (html: string): string => {
  const scripts = [...html.matchAll(/<script(?: type="text\/javascript"[^>]*)?>(.*?)<\/script>/gs)];
  const hashes = scripts.map(([, script = '']) => hashOf(script));
  return html.replace("script-src 'self'", ["script-src 'self'", ...hashes].join(' '));
};

const makeMovable = (html: string, page: string): string => {
  const root = relative(dirname(page), '.') || '.';
  return html.replace('<base href="/">', `<base href="${root}/">`);
};

for (const page of globSync('**/*.html', { cwd: site })) {
  const file = join(site, page);
  const html = readFileSync(file, 'utf8');
  writeFileSync(file, makeMovable(allowInlineScripts(inlineStyles(html)), page));
}
