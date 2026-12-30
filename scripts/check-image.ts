import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Starts the image the way an owner does, with an invented family.
const image = 'aner-viewer:check';
const folder = mkdtempSync(join(tmpdir(), 'aner-image-'));
const containers: string[] = [];
const docker = (...parts: readonly string[]): string =>
  execFileSync('docker', parts, { encoding: 'utf8' }).trim();

const makePackage = (name: string, site: object): string => {
  const content = join(folder, name);
  mkdirSync(join(content, 'people/ane-I1'), { recursive: true });
  mkdirSync(join(content, 'photos'));
  writeFileSync(join(content, 'tree.json'), JSON.stringify(site));
  writeFileSync(join(content, 'index.html'), 'not the viewer');
  writeFileSync(join(content, 'photos/1.jpg'), 'photo');
  writeFileSync(join(content, 'people/index.html'), '<title>Everyone</title>');
  writeFileSync(
    join(content, 'people/ane-I1/index.html'),
    '<link rel="canonical" href="https://address.invalid/people/ane-I1/" />',
  );
  const file = `${content}.zip`;
  execFileSync('zip', ['-q', '-r', '-0', file, '.'], { cwd: content });
  chmodSync(file, 0o644);
  return file;
};

const start = async (options: readonly string[]): Promise<string> => {
  const id = docker('run', '--detach', '--publish', '127.0.0.1::8080', ...options, image);
  containers.push(id);
  const address = `http://${docker('port', id, '8080').split('\n')[0]}/`;
  for (let tries = 0; tries < 50; tries++) {
    const answer = await fetch(address).catch(() => undefined);
    if (answer?.ok) return address;
    await setTimeout(100);
  }
  throw new Error(`The image did not start: ${docker('logs', id)}`);
};

const refusal = (options: readonly string[]): string => {
  const { status, stderr } = spawnSync('docker', ['run', '--rm', ...options, image], {
    encoding: 'utf8',
  });
  assert.notEqual(status, 0);
  return stderr;
};

const read = async (address: string): Promise<string> => {
  const answer = await fetch(address);
  assert.equal(answer.status, 200, address);
  return answer.text();
};

const site = { format: 1, title: '<Lind> & "$1"', description: 'A family', gedcom: '0 HEAD' };
const mount = (file: string): readonly string[] => ['--volume', `${file}:/family.zip:ro`];

try {
  docker('build', '--quiet', '--tag', image, '--file', 'viewer-image/Dockerfile', '.');
  const found = makePackage('found', { ...site, allowsSearch: true });
  const hidden = makePackage('hidden', { ...site, allowsSearch: false });
  const newer = makePackage('newer', { ...site, format: 2 });
  const gedcom = join(folder, 'family.ged');
  writeFileSync(gedcom, '0 HEAD\n1 CHAR UTF-8\n0 TRLR\n');

  const [open, closed] = await Promise.all([
    start([...mount(found), '--env', 'SITE_URL=https://family.example.com/']),
    start(mount(hidden)),
  ]);

  const page = await read(open);
  assert.match(page, /<title>&lt;Lind&gt; &amp; &quot;\$1&quot;<\/title>/);
  assert.match(page, /<link rel="canonical" href="https:\/\/family\.example\.com\/" \/>/);
  assert.match(page, /<app-root>/);
  assert.equal((await fetch(open)).headers.get('x-robots-tag'), null);
  assert.match(await read(`${open}people/ane-I1/`), /https:\/\/family\.example\.com\/people\//);
  assert.match(await read(`${open}robots.txt`), /https:\/\/family\.example\.com\/sitemap\.xml/);
  const sitemap = await read(`${open}sitemap.xml`);
  assert.match(sitemap, /<loc>https:\/\/family\.example\.com\/people\/ane-I1\/<\/loc>/);
  assert.equal(await read(`${open}photos/1.jpg`), 'photo');
  await Promise.all(['people.css', 'family.woff2', 'tree.json'].map((file) => read(open + file)));

  assert.equal((await fetch(closed)).headers.get('x-robots-tag'), 'noindex');
  assert.equal((await fetch(`${closed}people/`)).status, 404);
  assert.match(await read(closed), new RegExp(`canonical" href="${closed}"`));

  const files = createServer((_, response) => response.end(readFileSync(found)));
  await new Promise<void>((resolve) => files.listen(0, () => resolve()));
  const { port } = files.address() as { port: number };
  const fetched = await start([
    '--add-host=host.docker.internal:host-gateway',
    '--env',
    `TREE_URL=http://host.docker.internal:${port}/family.zip`,
  ]);
  assert.match(await read(fetched), /&lt;Lind&gt;/);
  files.close();

  assert.match(refusal(mount(gedcom)), /Other files are refused/);
  assert.match(refusal(mount(newer)), /newer Aner/);
  assert.match(refusal([]), /There is no file/);
  assert.match(refusal([...mount(found), '--env', 'SITE_URL=x";}']), /SITE_URL must be/);
  console.log('The image works');
} finally {
  if (containers.length > 0) docker('rm', '--force', ...containers);
  rmSync(folder, { recursive: true });
}
