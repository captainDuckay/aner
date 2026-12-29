import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const downloads = join(tmpdir(), 'aner-map');
mkdirSync(downloads, { recursive: true });

export const download = async (name: string, address: string, accept = '*/*'): Promise<string> => {
  const file = join(downloads, name);
  if (!existsSync(file)) {
    const answer = await fetch(address, { headers: { accept, 'user-agent': 'Mozilla/5.0' } });
    if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
    writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  }
  return file;
};

export const askWikidata = (name: string, query: string): Promise<string> =>
  download(
    `${name}.csv`,
    `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`,
    'text/csv',
  );

export const readLines = (file: string): readonly string[] =>
  readFileSync(file, 'utf8').split('\n').filter(Boolean);

export const save = (file: string, content: string): void => {
  writeFileSync(file, content);
  const [size, packed] = [content, gzipSync(content)].map(({ length }) =>
    Math.round(length / 1000),
  );
  console.log(`${file.split('/').at(-1)}: ${size} kB, ${packed} kB when sent`);
};
