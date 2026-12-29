import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const site = join(import.meta.dirname, '../dist/aner/browser');
const address = process.argv[2];
const [keyFile] = globSync('????????????????????????????????.txt', { cwd: site });

const wordsOf = (html: string): string =>
  [/<title>.*?<\/title>/s, /<meta name="description"[^>]*>/, /<main.*<\/main>/s]
    .map((part) => part.exec(html)?.[0] ?? '')
    .join(' ')
    .replace(/<(?!meta)[^>]*>|<!--.*?-->/gs, ' ')
    .replace(/\s+/g, ' ');

const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
const pages = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, page]) => page);

// Search engines know none of the pages until the key that vouches for them is on the site.
const isFirstTime = !(await fetch(new URL(keyFile, address))).ok;

const hasChanged = async (page: string): Promise<boolean> => {
  const live = await fetch(new URL(new URL(page).pathname, address));
  const built = readFileSync(join(site, new URL(page).pathname, 'index.html'), 'utf8');
  return isFirstTime || !live.ok || wordsOf(await live.text()) !== wordsOf(built);
};

const changes = await Promise.all(pages.map(hasChanged));
console.log(pages.filter((_, index) => changes[index]).join(' '));
