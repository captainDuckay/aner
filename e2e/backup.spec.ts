import { readFile } from 'node:fs/promises';
import { Download, Page, expect, test } from '@playwright/test';
import {
  card,
  choose,
  nameOf,
  openExample,
  openFile,
  smallFile,
  withoutFilePickers,
} from './journeys';

const picture = {
  name: 'Clara.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

const treeMenu = (page: Page) => page.getByRole('button', { name: /people?$|person$/ });

const downloadBackup = async (page: Page): Promise<Download> => {
  const started = page.waitForEvent('download');
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Download a backup' }).click();
  return started;
};

const rename = async (page: Page, title: string): Promise<void> => {
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill(title);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(treeMenu(page)).toContainText(title);
};

const renamePerson = async (page: Page, from: string, to: string): Promise<void> => {
  await card(page, from).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('First names').fill(to);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
};

const removeTree = async (page: Page, title: string): Promise<void> => {
  await page.getByRole('button', { name: `Remove ${title}` }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('link', { name: title })).toBeHidden();
};

test.beforeEach(async ({ page }) => {
  await withoutFilePickers(page);
});

test('a tree comes back whole from a backup, and never replaces a newer one', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);
  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await rename(page, 'Linden: my side?');
  const address = /tree\/\w+/.exec(page.url())?.[0] ?? '';

  const backup = await downloadBackup(page);
  expect(nameOf(backup)).toMatch(/^\d{4}-\d\d-\d\d Linden my side\.aner$/);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const file = await backup.path();
  const named = { name: 'kept.aner', mimeType: '', buffer: await readFile(file) };

  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(page).toHaveURL(new RegExp(address));

  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await expect(card(page, 'Clara Sofie Linden')).toBeVisible();
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(treeMenu(page)).toContainText('Linden: my side? (backup from');
  await expect(card(page, 'Clara Linden')).toBeVisible();

  await page.goto('/#/');
  await expect(page.locator('li[app-stored-tree]')).toHaveCount(2);
  await removeTree(page, 'Linden: my side? (backup');
  await removeTree(page, 'Linden: my side?');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(page).toHaveURL(new RegExp(address));
  await expect(treeMenu(page)).toContainText('Linden: my side?49 people');
  await expect
    .poll(() =>
      card(page, 'Clara Linden')
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test('knows what is saved when the backup is from a device whose clock is ahead', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2040-01-01'));
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);
  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  const backup = await downloadBackup(page);
  const file = { name: 'ahead.aner', mimeType: '', buffer: await readFile(await backup.path()) };
  await page.goto('/#/');
  await removeTree(page, 'Example: the Linden family');

  await page.clock.setFixedTime(new Date('2027-01-01'));
  await choose(page, 'Open a GEDCOM file', file);
  const saved = page.getByText('Saved', { exact: true });
  await expect(saved).toBeVisible();
  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await expect(page.getByText('Only in this browser')).toBeVisible();
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(saved).toBeVisible();
});

test('all trees go into one backup, and come back together', async ({ page }) => {
  await openExample(page);
  await page.goto('/#/');
  await openFile(page, smallFile);
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await renamePerson(page, 'Nora Berg', 'Nora Maria');
  await expect(card(page, 'Nora Maria Berg')).toBeVisible();

  await page.goto('/#/');
  await expect(page.getByText('Changes only in this browser')).toBeVisible();
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a backup of all trees' }).click();
  const backup = await started;
  expect(nameOf(backup)).toMatch(/^\d{4}-\d\d-\d\d Your trees\.aner$/);
  await expect(page.getByText('Changes only in this browser')).toBeHidden();
  const file = { name: 'all.aner', mimeType: '', buffer: await readFile(await backup.path()) };

  await removeTree(page, 'Berg family');
  await removeTree(page, 'Example: the Linden family');
  await choose(page, 'Open a GEDCOM file', file);
  await expect(page.getByText('2 trees are back.')).toBeVisible();
  await expect(page.locator('li[app-stored-tree]')).toHaveCount(2);
  await page.getByRole('link', { name: 'Berg family' }).click();
  await expect(card(page, 'Nora Maria Berg')).toBeVisible();
});

test('a file from the first version of the format opens, and half of one is refused', async ({
  page,
}) => {
  const buffer = await readFile('src/app/backup/released/version-1.aner');
  await page.goto('/');
  const half = buffer.subarray(0, buffer.length / 2);
  await choose(page, 'Open a GEDCOM file', { name: 'half.aner', mimeType: '', buffer: half });
  await expect(page.getByRole('alert')).toContainText('half.aner is damaged');

  await choose(page, 'Open a GEDCOM file', { name: 'old.aner', mimeType: '', buffer });
  await expect(page.getByText('2 trees are back.')).toBeVisible();
  await page.getByRole('link', { name: 'Familien Berg: mors side?' }).click();
  await expect(card(page, 'Åse Berg')).toBeVisible();
});

test('work goes on in the backup itself, in a browser that can save into it', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a site save into the file it opened');
  await page.addInitScript(() => {
    const findFile = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('berg.aner', { create: true });
    Reflect.set(window, 'showSaveFilePicker', async () => {
      document.title = 'Asked where to save';
      return findFile();
    });
    Reflect.set(window, 'showOpenFilePicker', async () => [await findFile()]);
  });
  await openExample(page);
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Save as a file' }).click();
  await expect(page.getByText('Saved to berg.aner')).toBeVisible();
  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.goto('/#/');
  await removeTree(page, 'Example: the Linden family');
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await expect(card(page, 'Clara Sofie Linden')).toBeVisible();
  await renamePerson(page, 'Clara Sofie Linden', 'Clara');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved to berg.aner')).toBeVisible();

  const copyFile = (from: string, to: string) =>
    page.evaluate(
      async ([source, target]) => {
        const folder = await navigator.storage.getDirectory();
        const stream = await (
          await folder.getFileHandle(target, { create: true })
        ).createWritable();
        await stream.write(await (await folder.getFileHandle(source)).getFile());
        await stream.close();
      },
      [from, to] as const,
    );
  await copyFile('berg.aner', 'older.aner');
  await renamePerson(page, 'Clara Linden', 'Clara Marie');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.evaluate(() =>
    Reflect.set(window, 'showOpenFilePicker', async () => [
      await (await navigator.storage.getDirectory()).getFileHandle('older.aner'),
    ]),
  );
  await page.evaluate(() => (location.hash = '#/'));
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await expect(treeMenu(page)).toContainText('(backup from');
  await renamePerson(page, 'Clara Linden', 'Clara Emilie');
  await page.evaluate(() => (document.title = 'Not asked'));
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page).toHaveTitle('Asked where to save');
});

test('packs a scanned page into AVIF in a backup and opens it back whole', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();

  // Draw a realistic noisy scanned document with dark ink strokes in the browser (~120 KB JPEG).
  const original = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 720;
    const context = canvas.getContext('2d')!;
    const frame = context.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const at = (y * canvas.width + x) * 4;
        const grain = (((x * 37 + y * 17 + ((x * y) % 19)) % 17) - 8) * 1.4;
        frame.data[at] = Math.min(255, Math.max(0, 228 + grain));
        frame.data[at + 1] = Math.min(255, Math.max(0, 215 + grain));
        frame.data[at + 2] = Math.min(255, Math.max(0, 186 + grain));
        frame.data[at + 3] = 255;
      }
    }
    context.putImageData(frame, 0, 0);
    context.strokeStyle = '#241a10';
    context.lineWidth = 2.5;
    for (let row = 60; row < canvas.height - 60; row += 34) {
      context.beginPath();
      context.moveTo(60, row);
      for (let x = 80; x < canvas.width - 60; x += 18) {
        context.lineTo(x, row + Math.sin(x * 0.17 + row) * 6);
      }
      context.stroke();
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((result) => resolve(result!), 'image/jpeg', 0.92),
    );
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  const scanBuffer = Buffer.from(original);
  expect(scanBuffer.length).toBeGreaterThan(40_000);

  await choose(page, 'Add photos', {
    name: 'Register-1842.jpg',
    mimeType: 'image/jpeg',
    buffer: scanBuffer,
  });
  await expect(page.getByRole('button', { name: 'Photo of Clara Linden' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Tree', exact: true }).click();

  // Downloading the whole tree as a .zip keeps the original JPEG intact for other programs.
  const startedZip = page.waitForEvent('download');
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Download the whole tree' }).click();
  const exportedZip = await readFile(await (await startedZip).path());
  expect(exportedZip.length).toBeGreaterThanOrEqual(scanBuffer.length);
  expect(exportedZip.toString('latin1')).toContain('Register-1842.jpg');
  await expect(page.locator('#tree-menu')).toBeHidden();

  // Downloading a backup packs the scan into AVIF at full resolution without altering storage.
  const backup = await downloadBackup(page);
  await expect(page.locator('app-notice-bar progress')).toBeHidden();
  const packed = await readFile(await backup.path());
  expect(packed.length).toBeLessThan(scanBuffer.length * 0.75);
  expect(packed.toString('latin1')).toContain('Register-1842.avif');

  // Exporting .zip AFTER a backup still outputs the untouched original JPEG from storage.
  const startedZipAfter = page.waitForEvent('download');
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Download the whole tree' }).click();
  const exportedZipAfter = await readFile(await (await startedZipAfter).path());
  expect(exportedZipAfter.length).toBeGreaterThanOrEqual(scanBuffer.length);
  expect(exportedZipAfter.toString('latin1')).toContain('Register-1842.jpg');
  await expect(page.locator('#tree-menu')).toBeHidden();

  // Comparing the tree against its own packed .aner backup finds no duplicate photos (R2).
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('link', { name: 'Compare with another tree' }).click();
  await choose(page, 'Choose a file', {
    name: 'packed.aner',
    mimeType: '',
    buffer: packed,
  });
  await expect(
    page.getByText('There is nothing in this file that your tree does not already have'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Tree', exact: true }).click();

  // Emptying photo storage and reopening the backup restores the missing packed photo (N1).
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('aner-photos');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').clear();
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', {
    name: 'packed.aner',
    mimeType: '',
    buffer: packed,
  });
  await expect
    .poll(() =>
      card(page, 'Clara Linden')
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);

  // Removing the tree completely and reopening the backup also restores it whole.
  await page.goto('/#/');
  await removeTree(page, 'Example: the Linden family');
  await choose(page, 'Open a GEDCOM file', {
    name: 'packed.aner',
    mimeType: '',
    buffer: packed,
  });
  await expect
    .poll(() =>
      card(page, 'Clara Linden')
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test('reloading a linked .aner keeps stored original photos untouched', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a site save into the file it opened');
  await page.addInitScript(() => {
    const findFile = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('linked.aner', { create: true });
    Reflect.set(window, 'showSaveFilePicker', async () => findFile());
    Reflect.set(window, 'showOpenFilePicker', async () => [await findFile()]);
  });

  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();

  const scan = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#e4d8ba';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#201810';
    context.lineWidth = 3;
    for (let y = 40; y < 440; y += 30) {
      context.beginPath();
      context.moveTo(40, y);
      context.lineTo(600, y + 6);
      context.stroke();
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((result) => resolve(result!), 'image/jpeg', 0.92),
    );
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  await choose(page, 'Add photos', {
    name: 'Scan1.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(scan),
  });
  await expect(page.getByRole('button', { name: 'Photo of Clara Linden' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Tree', exact: true }).click();

  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Save as a file' }).click();
  await expect(page.getByText('Saved to linked.aner')).toBeVisible();

  // Rewrite linked.aner in place (as a sync tool would) to bump lastModified, then focus window.
  const linkedBytes = await page.evaluate(async () => {
    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle('linked.aner');
    const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());
    await new Promise((resolve) => setTimeout(resolve, 25));
    const stream = await handle.createWritable();
    await stream.write(bytes);
    await stream.close();
    window.dispatchEvent(new Event('focus'));
    return [...bytes];
  });
  expect(Buffer.from(linkedBytes).toString('latin1')).toContain('Scan1.avif');
  await expect(page.getByText('linked.aner was changed by another program')).toBeVisible();

  // Browser photo storage must still hold the original JPEG, not the packed AVIF copy.
  const storedPhotos = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('aner-photos');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction('photos', 'readonly');
    const store = tx.objectStore('photos');
    const [keys, values] = await Promise.all([
      new Promise<readonly [string, string][]>((resolve, reject) => {
        const req = store.getAllKeys();
        req.onsuccess = () => resolve(req.result as unknown as readonly [string, string][]);
        req.onerror = () => reject(req.error);
      }),
      new Promise<readonly { content: Blob }[]>((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result as readonly { content: Blob }[]);
        req.onerror = () => reject(req.error);
      }),
    ]);
    db.close();
    return keys.map(([, file], index) => ({
      file,
      type: values[index].content.type,
      size: values[index].content.size,
    }));
  });
  expect(storedPhotos).toEqual([
    { file: 'photos/Scan1.jpg', type: 'image/jpeg', size: scan.length },
  ]);

  // If the stored file under the same name is a DIFFERENT photo, reloading the linked .aner
  // replaces it with the incoming packed photo instead of keeping the wrong picture (R1).
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('aner-photos');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction('photos', 'readwrite');
    const store = tx.objectStore('photos');
    const keys = await new Promise<readonly [string, string][]>((resolve, reject) => {
      const req = store.getAllKeys();
      req.onsuccess = () => resolve(req.result as unknown as readonly [string, string][]);
      req.onerror = () => reject(req.error);
    });
    store.put(
      { content: new Blob(['other-picture'], { type: 'image/jpeg' }), checksum: 123456 },
      keys[0],
    );
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();

    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle('linked.aner');
    const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());
    await new Promise((resolve) => setTimeout(resolve, 25));
    const stream = await handle.createWritable();
    await stream.write(bytes);
    await stream.close();
    window.dispatchEvent(new Event('focus'));
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const open = indexedDB.open('aner-photos');
          open.onsuccess = () => resolve(open.result);
          open.onerror = () => reject(open.error);
        });
        const tx = db.transaction('photos', 'readonly');
        const values = await new Promise<readonly { content: Blob }[]>((resolve, reject) => {
          const req = tx.objectStore('photos').getAll();
          req.onsuccess = () => resolve(req.result as readonly { content: Blob }[]);
          req.onerror = () => reject(req.error);
        });
        db.close();
        return values[0]?.content.type;
      }),
    )
    .toBe('image/avif');
});
