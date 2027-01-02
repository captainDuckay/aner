import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { areSameRecords, parseRecords, writeGedcom } from '../gedcom/functions';
import { isSamePhoto } from '../photo-archive/functions';
import { stampHeader } from '../tree-editing/functions';
import { unpackTree } from '../tree-package/functions';
import { checksumOf, deflateFile, readZip, writeZip } from '../zip/functions';
import { ZipEntry } from '../zip/models';
import { backupFormats, manifestName } from './constants';
import { bringUpToDate, isBackup, packBackup, readBackup } from './functions';
import { BackedUpTree, BackupContents, BackupFormat } from './models';
import { inventedTrees } from './testing';

const now = new Date(Date.UTC(2027, 0, 1, 12));
const folder = 'src/app/backup/released';
const open = async (file: Blob) => readBackup(await readZip(file));
const pack = async () => packBackup(await inventedTrees(), now);
const readPhotos = ({ photos }: BackedUpTree) =>
  Promise.all(
    photos.map(async (source) => {
      const photo = await source.read();
      return [source.file, await photo?.content.text(), photo?.content.type];
    }),
  );
const everyPhoto = [
  ['documents/birth-åse.pdf', 'a page', 'application/pdf'],
  ['C:\\Billeder\\Åse 1.jpg', 'a face', 'image/jpeg'],
  ['https://example.com/photos/1.jpg?size=large', 'a house', 'image/jpeg'],
];

const checkInventedTrees = async (trees: readonly BackedUpTree[]) => {
  const invented = await inventedTrees();
  expect(trees.map(({ id, title }) => [id, title])).toEqual(
    invented.map(({ entry }) => [entry.id, entry.title]),
  );
  trees.forEach((tree, index) => {
    const { entry, records } = invented[index];
    expect(tree.createdAt).toBe(entry.createdAt);
    expect(tree.changedAt).toBe(entry.changedAt);
    expect(tree.photosChangedAt).toBe(entry.photosChangedAt);
    const stamped = stampHeader(records, new Date(tree.savedAt));
    expect(writeGedcom(parseRecords(tree.gedcom))).toBe(writeGedcom(stamped));
    expect(areSameRecords(parseRecords(tree.gedcom), stamped)).toBe(true);
  });
  expect(await readPhotos(trees[0])).toEqual(everyPhoto);
  expect(await readPhotos(trees[1])).toEqual([]);
  expect(trees[0].damagedPhotos.size).toBe(0);
};

describe('every version that was ever released', () => {
  it.each(backupFormats.map(({ version }) => version))(
    'still opens version %i',
    async (version) => {
      const file = new Blob([readFileSync(`${folder}/version-${version}.aner`)]);
      const { trees, damagedTrees } = await open(file);
      expect(damagedTrees).toEqual([]);
      await checkInventedTrees(trees);
    },
  );

  it.each([...backupFormats])('never changes the schema of version $version', (format) => {
    const released: unknown = JSON.parse(
      readFileSync(`${folder}/version-${format.version}.schema.json`, 'utf8'),
    );
    expect(format.schema).toEqual(released);
  });

  it('counts versions from one, with a way from each to the next', () => {
    backupFormats.forEach(({ version, upgrade }, index) => {
      expect(version).toBe(index + 1);
      expect(upgrade !== undefined).toBe(index > 0);
    });
  });
});

describe('a backup', () => {
  it('gives back everything, and leaves out photos that were removed', async () => {
    const entries = await readZip(await pack());
    expect(isBackup(entries)).toBe(true);
    expect(entries.map(({ name }) => name)).toEqual([
      'aner.json',
      'README.txt',
      'trees/1/tree.ged',
      'trees/1/documents/birth-åse.pdf',
      'trees/1/photos/aase-1.jpg',
      'trees/1/photos/1.jpg',
      'trees/2/tree.ged',
    ]);
    await checkInventedTrees((await readBackup(entries)).trees);
  });

  it.each(['familien-linden.ged', 'skywalker-family.ged'])(
    'keeps every line of %s',
    async (name) => {
      const [{ entry }] = await inventedTrees();
      const records = parseRecords(readFileSync(`public/examples/${name}`, 'utf8'));
      const { trees } = await open(await packBackup([{ entry, records, photos: [] }], now));
      expect(areSameRecords(parseRecords(trees[0].gedcom), stampHeader(records, now))).toBe(true);
    },
  );

  it('never lets a photo take the place of another file, or leave the folder', async () => {
    const [tree] = await inventedTrees();
    const files = [
      'a%20b.jpg',
      'a b.jpg',
      'A b.jpg',
      'TREE.GED',
      './c.jpg',
      '%2E%2E/c.jpg',
      'caf%E9.jpg',
    ];
    const records = parseRecords(
      `0 HEAD\n0 @I1@ INDI\n${files.map((file) => `1 OBJE\n2 FILE ${file}`).join('\n')}`,
    );
    const photos = await Promise.all(
      files.map(async (file) => {
        const content = new Blob([file]);
        return { file, content, checksum: await checksumOf(content) };
      }),
    );
    const entries = await readZip(await packBackup([{ ...tree, records, photos }], now));
    const names = entries.map(({ name }) => name);
    expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length);
    expect(names.filter((name) => /(?:^|\/)\.{1,2}\//.test(name))).toEqual([]);
    const { trees } = await readBackup(entries);
    expect((await readPhotos(trees[0])).map(([file, text]) => [file, text])).toEqual(
      files.map((file) => [file, file]),
    );
  });

  it('opens when somebody unpacked it and packed it again', async () => {
    const entries = (await readZip(await pack())).map((entry) => ({
      ...entry,
      name: `2027-01-01 Berg/${entry.name}`.normalize('NFD'),
    }));
    await checkInventedTrees((await readBackup(entries)).trees);
  });

  it('opens as an ordinary file with photos in an Aner that does not know backups', async () => {
    const unpacked = await unpackTree(await pack());
    const text = new TextDecoder().decode(unpacked?.data);
    expect(text).toContain('1 NAME Åse /Berg/');
    expect(unpacked?.photosFor(parseRecords(text)).map(({ file }) => file)).toContain(
      'documents/birth-åse.pdf',
    );
  });

  it('deflates compressible PDFs, packs photos to AVIF paths, and keeps original GEDCOM names and URLs', async () => {
    const [tree] = await inventedTrees();
    const bigPdf = new Blob(['%PDF-1.4\n' + 'Church register entry line.\n'.repeat(200)], {
      type: 'application/pdf',
    });
    const fakeJpg = new Blob([new Uint8Array(20 * 1024)], { type: 'image/jpeg' });
    const webJpg = new Blob([new Uint8Array(20 * 1024)], { type: 'image/jpeg' });
    const alreadyAvif = new Blob([new Uint8Array(20 * 1024)], { type: 'image/avif' });
    const fakeAvif = new Blob(['avif-bytes'], { type: 'image/avif' });
    const webUrl = 'https://example.com/photos/1.jpg?size=large';
    const records = parseRecords(
      [
        '0 HEAD',
        '0 @I1@ INDI',
        '1 OBJE',
        '2 FILE documents/book.pdf',
        '3 FORM pdf',
        '1 OBJE',
        '2 FILE photos/scan.jpg',
        '3 FORM jpg',
        '1 OBJE',
        `2 FILE ${webUrl}`,
        '3 FORM jpg',
        '1 OBJE',
        '2 FILE photos/done.avif',
        '3 FORM avif',
      ].join('\n'),
    );
    const fakeJpgChecksum = await checksumOf(fakeJpg);
    const webJpgChecksum = await checksumOf(webJpg);
    const photos = [
      { file: 'documents/book.pdf', content: bigPdf, checksum: await checksumOf(bigPdf) },
      { file: 'photos/scan.jpg', content: fakeJpg, checksum: fakeJpgChecksum },
      { file: webUrl, content: webJpg, checksum: webJpgChecksum },
      {
        file: 'photos/done.avif',
        content: alreadyAvif,
        checksum: await checksumOf(alreadyAvif),
      },
    ];
    const steps: (readonly [number, number])[] = [];
    const backup = await packBackup([{ ...tree, records, photos }], now, {
      packPhoto: async (photo) => ({
        ...photo,
        content: fakeAvif,
        checksum: await checksumOf(fakeAvif),
        original: { checksum: photo.checksum, size: photo.content.size },
      }),
      onProgress: (done, total) => steps.push([done, total]),
    });
    expect(steps).toEqual([
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
    expect(backup.size).toBeLessThan(bigPdf.size + alreadyAvif.size);
    const entries = await readZip(backup);
    const names = entries.map(({ name }) => name);
    expect(names).toContain('packed.json');
    expect(names).toContain('trees/1/photos/scan.avif');
    expect(names).toContain('trees/1/photos/1.avif');
    const { trees } = await readBackup(entries);
    // Original file keys (including web URLs) stay intact in tree.ged and aner.json.
    expect(trees[0].gedcom).toContain('2 FILE photos/scan.jpg\n3 FORM jpg');
    expect(trees[0].gedcom).toContain(`2 FILE ${webUrl}\n3 FORM jpg`);
    expect(await readPhotos(trees[0])).toEqual([
      ['documents/book.pdf', await bigPdf.text(), 'application/pdf'],
      ['photos/scan.jpg', 'avif-bytes', 'image/avif'],
      [webUrl, 'avif-bytes', 'image/avif'],
      ['photos/done.avif', await alreadyAvif.text(), 'image/avif'],
    ]);
    // Packed photos carry their original (checksum, size) identity for comparisons and reloads.
    const restoredScan = await trees[0].photos[1].read();
    expect(restoredScan?.original).toEqual({ checksum: fakeJpgChecksum, size: fakeJpg.size });
    expect(isSamePhoto({ content: fakeJpg, checksum: fakeJpgChecksum }, restoredScan)).toBe(true);
    const otherJpg = new Blob(['different-image-bytes'], { type: 'image/jpeg' });
    expect(
      isSamePhoto({ content: otherJpg, checksum: await checksumOf(otherJpg) }, restoredScan),
    ).toBe(false);
  });

  it('avoids archive path collisions when both scan.jpg and scan.avif exist', async () => {
    const [tree] = await inventedTrees();
    const fakeJpg = new Blob([new Uint8Array(20 * 1024)], { type: 'image/jpeg' });
    const existingAvif = new Blob(['existing-avif'], { type: 'image/avif' });
    const packedAvif = new Blob(['packed-avif'], { type: 'image/avif' });
    const records = parseRecords(
      [
        '0 HEAD',
        '0 @I1@ INDI',
        '1 OBJE',
        '2 FILE photos/scan.jpg',
        '1 OBJE',
        '2 FILE photos/scan.avif',
      ].join('\n'),
    );
    const photos = [
      { file: 'photos/scan.jpg', content: fakeJpg, checksum: await checksumOf(fakeJpg) },
      { file: 'photos/scan.avif', content: existingAvif, checksum: await checksumOf(existingAvif) },
    ];
    const backup = await packBackup([{ ...tree, records, photos }], now, {
      packPhoto: async (photo) => ({
        ...photo,
        content: packedAvif,
        checksum: await checksumOf(packedAvif),
      }),
    });
    const entries = await readZip(backup);
    const names = entries.map(({ name }) => name);
    expect(names).toContain('trees/1/photos/scan.avif');
    expect(names).toContain('trees/1/photos/scan-2.avif');
    const { trees } = await readBackup(entries);
    expect(await readPhotos(trees[0])).toEqual([
      ['photos/scan.jpg', 'packed-avif', 'image/avif'],
      ['photos/scan.avif', 'existing-avif', 'image/avif'],
    ]);
  });
});

describe('a backup without Aner', () => {
  let place: string;
  beforeEach(() => (place = mkdtempSync(join(tmpdir(), 'aner-backup-'))));
  afterEach(() => rmSync(place, { recursive: true }));

  it('unpacks to a family other programs can read', async () => {
    const file = join(place, 'backup.zip');
    writeFileSync(file, new Uint8Array(await (await pack()).arrayBuffer()));
    expect(execFileSync('unzip', ['-t', file]).toString()).toContain('No errors');
    execFileSync('unzip', ['-q', file, 'README.txt', 'trees/1/tree.ged'], { cwd: place });
    expect(readFileSync(join(place, 'README.txt'), 'utf8')).toContain('.zip');
    expect(readFileSync(join(place, 'trees/1/tree.ged'), 'utf8')).toContain('1 NAME Åse /Berg/');
    expect(existsSync(join(place, 'trees/2/tree.ged'))).toBe(false);
  });
});

describe('a damaged backup', () => {
  const spoil = (entry: ZipEntry): ZipEntry => ({ ...entry, checksum: entry.checksum ^ 1 });
  const openSpoiled = async (change: (entry: ZipEntry) => readonly ZipEntry[]) =>
    readBackup((await readZip(await pack())).flatMap(change));

  it('keeps photos that are damaged, and tells which', async () => {
    const { trees } = await openSpoiled((entry) => [
      entry.name.endsWith('.pdf') ? spoil(entry) : entry,
    ]);
    expect(await readPhotos(trees[0])).toEqual(everyPhoto);
    expect([...trees[0].damagedPhotos]).toEqual(['documents/birth-åse.pdf']);
  });

  it('goes on without photos that are gone or cannot be read', async () => {
    const { trees } = await openSpoiled((entry) => {
      if (entry.name.endsWith('.pdf')) return [];
      if (!entry.name.endsWith('/1.jpg')) return [entry];
      return [{ ...entry, read: () => Promise.reject(new Error('The file is damaged')) }];
    });
    expect((await readPhotos(trees[0])).map(([, text]) => text)).toEqual(['a face', undefined]);
    expect(trees[0].damagedPhotos.size).toBe(2);
  });

  it('opens the trees that are whole, and names the others', async () => {
    const { trees, damagedTrees } = await openSpoiled((entry) => [
      entry.name === 'trees/1/tree.ged' ? spoil(entry) : entry,
    ]);
    expect(trees.map(({ title }) => title)).toEqual(['Strand']);
    expect(damagedTrees).toEqual(['Familien Berg: mors side?']);
  });

  it('does not trust a manifest that was altered', async () => {
    const opened = openSpoiled((entry) => [entry.name === manifestName ? spoil(entry) : entry]);
    await expect(opened).rejects.toMatchObject({ kind: 'damaged' });
  });

  it('never takes a photo for a page', async () => {
    const entries = await readZip(await pack());
    const text = await (await entries[0].read()).text();
    const [manifest] = await readZip(
      writeZip(
        [
          await deflateFile(
            manifestName,
            new Blob([text.replaceAll('"image/jpeg"', '"text/html"')]),
          ),
        ],
        now,
      ),
    );
    const { trees } = await readBackup([manifest, ...entries.slice(1)]);
    expect(await readPhotos(trees[0])).toEqual(everyPhoto);
  });

  it.each([
    ['no tree is whole', 'damaged', (text: string) => text.replaceAll('/tree.ged', '/gone.ged')],
    ['the manifest is cut', 'damaged', (text: string) => text.slice(0, 90)],
    ['the manifest is empty', 'damaged', () => 'null'],
    ['something is missing', 'damaged', (text: string) => text.replaceAll('"title"', '"name"')],
    ['a day does not exist', 'damaged', (text: string) => text.replaceAll('-12-', '-99-')],
    ['it is something else', 'damaged', (text: string) => text.replace('aner-backup', 'other')],
    ['it is newer', 'newer', (text: string) => text.replace('"version": 1', '"version": 99')],
  ])('says so when %s', async (_, kind, change) => {
    const entries = await readZip(await pack());
    const text = await (await entries[0].read()).text();
    const [manifest] = await readZip(
      writeZip([await deflateFile(manifestName, new Blob([change(text)]))], now),
    );
    await expect(readBackup([manifest, ...entries.slice(1)])).rejects.toMatchObject({ kind });
  });
});

describe('moving a backup forward', () => {
  const schemaWith = (version: number, name: string) => ({
    properties: { format: {}, version: { enum: [version] }, [name]: { type: 'string' } },
    required: [name],
  });
  const change = (contents: BackupContents, manifest: object): BackupContents => ({
    ...contents,
    manifest: { format: 'aner-backup', ...manifest },
  });
  const formats: readonly BackupFormat[] = [
    { version: 1, schema: schemaWith(1, 'name') },
    {
      version: 2,
      schema: schemaWith(2, 'title'),
      upgrade: (contents) =>
        change(contents, { version: 2, title: (contents.manifest as { name: string }).name }),
    },
    {
      version: 3,
      schema: schemaWith(3, 'heading'),
      upgrade: async (contents) => {
        const text = await (await contents.files.get('tree.ged')?.())?.content.text();
        const { title } = contents.manifest as { title: string };
        return change(contents, { version: 3, heading: `${title}: ${text}` });
      },
    },
  ];
  const contentsOf = (manifest: object): BackupContents => ({
    manifest: { format: 'aner-backup', ...manifest },
    files: new Map([
      ['tree.ged', async () => ({ content: new Blob(['0 HEAD']), checksum: 0, isDamaged: false })],
    ]),
  });

  it.each([
    { version: 1, name: 'Berg' },
    { version: 2, title: 'Berg' },
  ])('takes every step from version $version, also in the files', async (manifest) => {
    const { manifest: newest } = await bringUpToDate(contentsOf(manifest), formats);
    expect(newest).toEqual({ format: 'aner-backup', version: 3, heading: 'Berg: 0 HEAD' });
  });

  it('leaves the newest as it is', async () => {
    const contents = contentsOf({ version: 3, heading: 'Berg' });
    expect(await bringUpToDate(contents, formats)).toBe(contents);
  });

  it('stops when a step makes something the next version does not know', async () => {
    const broken = [formats[0], { ...formats[1], upgrade: (same: BackupContents) => same }];
    await expect(
      bringUpToDate(contentsOf({ version: 1, name: 'Berg' }), broken),
    ).rejects.toMatchObject({ kind: 'damaged' });
  });
});
