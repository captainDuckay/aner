import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const site = join(import.meta.dirname, '../dist/aner/browser');
const address = process.argv[2];
const roundsWithoutMisses = 3;
const pauseMs = 3_000;

const files = [
  'offline.js',
  ...globSync(
    ['{chunk,main,styles}-*', 'pages/**/*.txt', 'viewer/{chunk,main}-*', 'viewer/index.html'],
    { cwd: site },
  ),
];

const hasArrived = async (file: string): Promise<boolean> => {
  const response = await fetch(new URL(file, address), { headers: { Connection: 'close' } });
  return (await response.text()) === readFileSync(join(site, file), 'utf8');
};

// A new release reaches Cloudflare's servers one by one, so a single good answer proves little.
for (let round = 0; round < roundsWithoutMisses;) {
  const answers = await Promise.all(files.map(hasArrived));
  const missing = answers.filter((answer) => !answer).length;
  console.log(missing === 0 ? 'Every file has arrived' : `${missing} files are on their way`);
  round = missing === 0 ? round + 1 : 0;
  await setTimeout(pauseMs);
}
