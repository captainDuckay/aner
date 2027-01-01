import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { checksumOf, deflateFile, readZip, writeZip } from './functions';

const now = new Date(2026, 0, 31, 12, 30);
const fileOf = async (name: string, text: string) => {
  const content = new Blob([text]);
  return { name, content, checksum: await checksumOf(content) };
};
const textOf = async (blob: Blob) => new TextDecoder().decode(await blob.arrayBuffer());

describe('zip files', () => {
  let folder: string;
  beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'aner-zip-'))));
  afterEach(() => rmSync(folder, { recursive: true }));

  it('knows the usual checksum', async () => {
    expect(await checksumOf(new Blob(['123456789']))).toBe(0xcbf43926);
  });

  it('reads back what it wrote', async () => {
    const zip = writeZip(
      [await fileOf('gedcom.ged', '0 HEAD'), await fileOf('photos/Søster Åse.jpg', 'x')],
      now,
    );
    const entries = await readZip(zip);
    expect(entries.map(({ name, size }) => [name, size])).toEqual([
      ['gedcom.ged', 6],
      ['photos/Søster Åse.jpg', 1],
    ]);
    expect(await textOf(await entries[0].read())).toBe('0 HEAD');
  });

  it('makes text smaller in a way other programs accept', async () => {
    const text = 'Søren Jensen, gårdmand. '.repeat(500);
    const zip = writeZip(
      [await deflateFile('tree.ged', new Blob([text])), await fileOf('photos/a.txt', 'kept')],
      now,
    );
    expect(zip.size).toBeLessThan(600);
    const [entry, photo] = await readZip(zip);
    expect(await textOf(await entry.read())).toBe(text);
    expect(await textOf(await photo.read())).toBe('kept');

    const written = join(folder, 'small.zip');
    writeFileSync(written, new Uint8Array(await zip.arrayBuffer()));
    expect(execFileSync('unzip', ['-p', written, 'tree.ged']).toString()).toBe(text);
  });

  it('writes files other programs accept, and reads files they packed', async () => {
    const written = join(folder, 'written.zip');
    const zip = writeZip([await fileOf('photos/a.txt', 'kept')], now);
    writeFileSync(written, new Uint8Array(await zip.arrayBuffer()));
    expect(execFileSync('unzip', ['-t', written]).toString()).toContain('No errors');

    const text = 'the same words again and again. '.repeat(200);
    writeFileSync(join(folder, 'long.txt'), text);
    execFileSync('zip', ['-q', 'packed.zip', 'long.txt'], { cwd: folder });
    const [entry] = await readZip(new Blob([readFileSync(join(folder, 'packed.zip'))]));
    expect(await textOf(await entry.read())).toBe(text);
    expect(entry.checksum).toBe(await checksumOf(new Blob([text])));
  });

  it('refuses something else', async () => {
    await expect(readZip(new Blob(['0 HEAD']))).rejects.toThrow('not a zip file');
  });
});
