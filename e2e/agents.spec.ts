import { readFile } from 'node:fs/promises';
import { Page, expect, test } from '@playwright/test';
import type { EditorRequest } from '../src/app/editor/types';
import { findProblems } from './axe';
import { choose, openExample, openFile, smallFile, withoutFilePickers } from './journeys';

interface Tool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: string | object;
}

interface AgentContext {
  readonly getTools: () => Promise<readonly Tool[]>;
  readonly executeTool: (tool: Tool, input: object) => Promise<string>;
}

type Answer = Readonly<Record<string, unknown>>;

// A new form does not pass the type check until it has a tool that does the same.
const toolPerForm: Readonly<Record<EditorRequest['kind'], string>> = {
  title: 'updateTree',
  person: 'updatePerson',
  relative: 'addPerson',
  event: 'saveEvent',
  merge: 'mergePeople',
  search: 'saveSearch',
  source: 'updateSource',
  name: 'saveName',
  note: 'saveNote',
};

const longest = { name: 30, description: 500, parameter: 150 };

const listTools = (page: Page): Promise<readonly Omit<Tool, 'inputSchema'>[]> =>
  page.evaluate(async () => {
    const context = (document as unknown as { modelContext: AgentContext }).modelContext;
    return (await context.getTools()).map(({ name, description }) => ({ name, description }));
  });

const use = (page: Page, name: string, input: object = {}): Promise<Answer> =>
  page.evaluate(
    async ([wanted, given]) => {
      const context = (document as unknown as { modelContext: AgentContext }).modelContext;
      const tool = (await context.getTools()).find((candidate) => candidate.name === wanted);
      if (!tool) throw new Error(`No tool ${wanted}`);
      return JSON.parse(await context.executeTool(tool, given)) as Answer;
    },
    [name, input] as const,
  );

const waitForTools = (page: Page): Promise<void> =>
  expect.poll(async () => (await listTools(page)).length).toBeGreaterThan(0);

test.use({ launchOptions: { args: ['--enable-features=WebMCP'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium has WebMCP');

test('an agent finds its tools on the front page, described briefly', async ({ page }) => {
  await page.goto('/');
  await waitForTools(page);
  const tools = await listTools(page);
  const tooLong = tools.filter(
    ({ name, description }) =>
      name.length > longest.name || description.length > longest.description,
  );
  expect(tooLong).toEqual([]);
  expect(tools.map(({ name }) => name)).toEqual(expect.arrayContaining(Object.values(toolPerForm)));
  expect(await use(page, 'getTree')).toMatchObject({
    error: expect.stringContaining('No tree is open'),
  });
  expect(await use(page, 'getPerson', { id: 'I1' })).toEqual({
    error: 'personId is missing. id is not known here.',
  });
});

test('an agent opens a tree, reads it and shows a person', async ({ page }) => {
  await page.goto('/');
  await waitForTools(page);
  const tree = await use(page, 'openTree', { treeId: 'example' });
  expect(tree).toMatchObject({ people: 49, startPerson: { name: 'Clara Linden' } });
  await expect(page.getByRole('status').filter({ hasText: 'An AI agent' })).toBeVisible();
  await expect(page).toHaveURL(/#\/tree\//);

  const { people } = (await use(page, 'findPeople', { query: 'jonas linden' })) as {
    people: readonly { id: string }[];
  };
  await use(page, 'showPerson', { personId: people[0].id });
  await expect(page.getByRole('heading', { level: 1, name: /Jonas/ })).toBeVisible();
  const { chapters } = (await use(page, 'getTimeAndPlace', { personId: people[0].id })) as {
    chapters: readonly { place: string }[];
  };
  expect(chapters.map(({ place }) => place)).toEqual(['Ribe', 'Copenhagen']);
  expect(await use(page, 'openTree', { treeId: 'missing' })).toMatchObject({
    error: expect.stringContaining('listTrees'),
  });
});

test('what an agent changes can be seen and undone, but not what the person did', async ({
  page,
}) => {
  await openExample(page);
  await waitForTools(page);
  const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  const { id: personId } = startPerson;
  await use(page, 'saveNote', { personId, text: 'Collects stamps.' });
  await use(page, 'addPerson', { personId, relation: 'sibling', givenName: 'Viggo' });
  await expect(page.getByRole('button', { name: /50 people$/ })).toBeVisible();

  await page.getByRole('button', { name: /AI agent/ }).click();
  const details = page.getByRole('region', { name: 'AI agent' });
  await expect(details.getByRole('listitem')).toHaveText([
    'Added Viggo',
    /Wrote a note about Clara/,
  ]);
  await details.getByRole('button', { name: 'Undo its changes' }).click();
  await expect(details).toContainText('It has not changed anything.');
  await expect(page.getByRole('button', { name: /49 people$/ })).toBeVisible();
  await page.keyboard.press('Escape');

  await use(page, 'saveNote', { personId, text: 'Collects stamps.' });
  await use(page, 'showPerson', { personId });
  await page.getByRole('button', { name: 'Write a note' }).click();
  await page.getByLabel('What do you want to remember?').fill('Has moved.');
  expect(await use(page, 'saveNote', { personId, text: 'At the same time.' })).toMatchObject({
    error: expect.stringContaining('filling in a form'),
  });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Has moved.')).toBeVisible();
  expect(await use(page, 'undoChange')).toMatchObject({
    error: expect.stringContaining('not made by you'),
  });
});

test('an agent merges two people, names the tree and downloads it', async ({ page }) => {
  await openExample(page);
  await waitForTools(page);
  const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  const addViggo = async (birthDate: string) => {
    const facts = { givenName: 'Viggo', birthDate };
    const added = await use(page, 'addPerson', {
      personId: startPerson.id,
      relation: 'sibling',
      ...facts,
    });
    return added['personId'] as string;
  };
  const [keptPersonId, otherPersonId] = [await addViggo('1990'), await addViggo('4 May 1990')];
  await use(page, 'showPerson', { personId: otherPersonId });
  expect(await use(page, 'mergePeople', { keptPersonId, otherPersonId })).toMatchObject({
    hasChanged: true,
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Viggo' })).toBeVisible();

  expect(await use(page, 'updateTree', { title: 'Our family' })).toMatchObject({
    title: 'Our family',
    people: 50,
  });
  await expect(page.getByRole('button', { name: 'Our family 50 people' })).toBeVisible();

  const downloading = page.waitForEvent('download');
  expect(await use(page, 'exportTree', { format: 'withoutPhotos' })).toEqual({
    downloaded: 'Our family.ged',
  });
  const gedcom = await readFile(await (await downloading).path(), 'utf8');
  expect(gedcom.match(/^1 NAME Viggo/gm)).toHaveLength(1);
  expect(gedcom).toContain('2 DATE 4 MAY 1990');
});

test('a download holds the tree it was asked for, also when another one is opened meanwhile', async ({
  page,
}) => {
  await page.goto('/');
  await waitForTools(page);
  await use(page, 'startTree', { givenName: 'Asta', surname: 'Vang' });
  const { trees } = (await use(page, 'listTrees')) as {
    trees: readonly { treeId: string }[];
  };
  await openExample(page);
  await waitForTools(page);

  const isSwitched = Promise.withResolvers<void>();
  await page.route('**/*.js', async (route) => {
    await isSwitched.promise;
    await route.continue();
  });
  const downloading = page.waitForEvent('download');
  const exporting = use(page, 'exportTree', { format: 'withoutPrivatePeople' });
  await use(page, 'openTree', { treeId: trees[0].treeId });
  await expect(page.getByRole('button', { name: /^Asta Vang|1 person/ }).first()).toBeVisible();
  isSwitched.resolve();
  await exporting;
  const gedcom = await readFile(await (await downloading).path(), 'utf8');
  expect(gedcom).toContain('/Linden/');
  expect(gedcom).not.toContain('Asta');
});

const pixel =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

interface FileAnswer {
  readonly fileId: string;
  readonly fileName: string;
  readonly caption?: string;
  readonly isMainPhoto?: boolean;
}

const listFiles = async (page: Page, personId: string) =>
  ((await use(page, 'getPerson', { personId }))['files'] ?? []) as readonly FileAnswer[];

test('what is changed while a download is being made is not in it, and still has to be saved', async ({
  page,
}) => {
  await openExample(page);
  await waitForTools(page);
  const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  const personId = startPerson.id;
  await use(page, 'addFile', { personId, fileName: 'Clara.png', content: pixel });

  const isChanged = Promise.withResolvers<void>();
  await page.route('**/*.js', async (route) => {
    await isChanged.promise;
    await route.continue();
  });
  const downloading = page.waitForEvent('download');
  const exporting = use(page, 'exportTree', { format: 'whole' });
  await use(page, 'saveNote', { personId, text: 'Was a midwife.' });
  isChanged.resolve();
  await exporting;
  await downloading;
  expect(await use(page, 'getTree')).toMatchObject({ hasChangesOnlyInThisBrowser: true });
  await use(page, 'undoChange');
  expect(await use(page, 'getTree')).toMatchObject({ hasChangesOnlyInThisBrowser: false });
});

test('an agent adds photos, describes one, shows it and removes it', async ({ page }) => {
  await openExample(page);
  await waitForTools(page);
  const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  const { id: personId } = startPerson;
  const beach = { fileName: 'beach.png', content: pixel, caption: 'At the beach' };
  expect(await use(page, 'addFile', { personId, ...beach })).toMatchObject({ hasChanged: true });
  expect(
    await use(page, 'addFile', { personId, fileName: 'a.png', content: 'aGVq' }),
  ).toMatchObject({ error: expect.stringContaining('could not be added') });

  expect(await use(page, 'askForFiles', { purpose: 'addFiles', personId })).toMatchObject({
    asked: expect.stringContaining('button'),
  });
  await expect(page.getByText('asks for photos or documents about Clara Linden')).toBeVisible();
  await choose(page, 'Choose files', {
    name: 'Clara.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pixel, 'base64'),
  });
  await expect.poll(async () => (await listFiles(page, personId)).length).toBe(2);
  await expect(page.getByText('asks for photos')).toBeHidden();

  const [first, second] = await listFiles(page, personId);
  expect(first).toMatchObject({ caption: 'At the beach', isMainPhoto: true });
  await use(page, 'updateFile', {
    personId,
    fileId: second.fileId,
    caption: 'Clara',
    isMainPhoto: true,
  });
  const [main] = await listFiles(page, personId);
  expect(main).toMatchObject({ caption: 'Clara', isMainPhoto: true });
  await use(page, 'showPerson', { personId, fileId: main.fileId });
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await expect(viewer.getByRole('img', { name: 'Clara' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();

  const downloading = page.waitForEvent('download');
  expect(await use(page, 'downloadFile', { personId, fileId: main.fileId })).toEqual({
    downloaded: 'Clara.png',
  });
  expect((await readFile(await (await downloading).path())).toString('base64')).toBe(pixel);

  await use(page, 'removeEntry', { personId, entryId: main.fileId });
  expect(await listFiles(page, personId)).toHaveLength(1);
  await use(page, 'undoChange');
  expect(await listFiles(page, personId)).toHaveLength(2);
  await use(page, 'redoChange');
  expect(await listFiles(page, personId)).toHaveLength(1);
});

test('a file the person chooses never ends up in a tree that was opened meanwhile', async ({
  page,
}) => {
  await openExample(page);
  await waitForTools(page);
  const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  await use(page, 'askForFiles', { purpose: 'addFiles', personId: startPerson.id });
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose files' }).click();
  const chooser = await choosing;
  await use(page, 'startTree', { givenName: 'Asta' });
  await chooser.setFiles({
    name: 'Clara.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pixel, 'base64'),
  });
  await expect(page.getByText('The tree has changed in the meantime')).toBeVisible();
  const { startPerson: asta } = (await use(page, 'getTree')) as { startPerson: { id: string } };
  expect(asta.id).toBe(startPerson.id);
  expect(await listFiles(page, asta.id)).toEqual([]);
});

test('an agent asks for a file to compare with, and takes what is new', async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
  await waitForTools(page);
  await use(page, 'askForFiles', { purpose: 'openTree' });
  await choose(page, 'Choose a file', {
    name: smallFile.name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(smallFile.text),
  });
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  expect(await use(page, 'compareTrees')).toMatchObject({
    error: expect.stringContaining('not compared'),
  });

  const newer = smallFile.text
    .replace('2 DATE ABT 1902', '2 DATE 12 MAY 1902\n2 PLAC Bergen')
    .replace('1 FAMS @F1@', '1 FAMS @F1@\n1 FAMC @F2@')
    .replace('0 @F1@ FAM', '0 @I3@ INDI\n1 NAME Oskar /Berg/\n1 SEX M\n1 FAMS @F2@\n0 @F1@ FAM')
    .replace('0 TRLR', '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I2@\n0 TRLR');
  await use(page, 'askForFiles', { purpose: 'compareTrees' });
  await choose(page, 'Choose a file', {
    name: 'cousin.ged',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(newer),
  });
  await expect(page.getByRole('heading', { name: 'Compared with Cousin' })).toBeVisible();
  expect(await use(page, 'compareTrees')).toMatchObject({ newPeople: 1, newDetails: 2 });

  const { branches } = (await use(page, 'listDifferences', { part: 'newPeople' })) as {
    branches: readonly { branchId: string }[];
  };
  const branchIds = branches.map(({ branchId }) => branchId);
  expect(await use(page, 'takeFromOtherTree', { branchIds })).toMatchObject({
    done: 'Took 1 person from Cousin',
    left: { newPeople: 0, newDetails: 2 },
  });
  expect(await use(page, 'takeFromOtherTree', { everything: 'newDetails' })).toMatchObject({
    left: { newDetails: 0 },
  });
  expect(await use(page, 'findPeople', { query: 'oskar' })).toMatchObject({ total: 1 });

  await page.getByRole('button', { name: /AI agent/ }).click();
  const details = page.getByRole('region', { name: 'AI agent' });
  await expect(details.getByRole('listitem')).toHaveText([/Took 2 details/, /Took 1 person/]);
  await details.getByRole('button', { name: 'Undo its changes' }).click();
  expect(await use(page, 'findPeople', { query: 'oskar' })).toMatchObject({ total: 0 });
});

test('an agent compares two trees in the browser, and keeps what is here', async ({ page }) => {
  await withoutFilePickers(page);
  for (const died of ['1980', '1979']) {
    await page.goto('/#/');
    const text = smallFile.text.replace('1 DEAT Y', `1 DEAT\n2 DATE ${died}`);
    await openFile(page, { name: `berg ${died}.ged`, text });
    await page.getByRole('button', { name: /Nora Berg/ }).click();
  }
  await waitForTools(page);
  const { openTreeId, trees } = (await use(page, 'listTrees')) as {
    openTreeId: string;
    trees: readonly { treeId: string }[];
  };
  expect(await use(page, 'compareTrees', { treeId: openTreeId })).toMatchObject({
    error: expect.stringContaining('the tree that is open'),
  });
  const treeId = trees.find((tree) => tree.treeId !== openTreeId)?.treeId;
  expect(await use(page, 'compareTrees', { treeId })).toMatchObject({ disagreements: 1 });
  const { people } = (await use(page, 'listDifferences', { part: 'disagreements' })) as {
    people: readonly { differences: readonly { differenceId: string }[] }[];
  };
  const differenceIds = people[0].differences.map(({ differenceId }) => differenceId);
  expect(await use(page, 'keepMine', { differenceIds })).toMatchObject({ disagreements: 0 });
  await use(page, 'updateTree', { title: 'Our family' });
  expect(await use(page, 'undoChange')).toEqual({ undone: 'Renamed the tree to Our family' });
  await expect(page.getByRole('button', { name: 'Berg 1979 2 people' })).toBeVisible();
  expect(await use(page, 'redoChange')).toEqual({ done: 'Renamed the tree to Our family' });
  await expect(page.getByRole('button', { name: 'Our family 2 people' })).toBeVisible();
});

test('an agent starts a tree for someone', async ({ page }) => {
  await page.goto('/');
  await waitForTools(page);
  const tree = await use(page, 'startTree', { givenName: 'Asta', surname: 'Berg', sex: 'female' });
  expect(tree).toMatchObject({ people: 1, startPerson: { name: 'Asta Berg' } });
  const { trees } = (await use(page, 'listTrees')) as { trees: readonly object[] };
  expect(trees).toHaveLength(1);
});

test('agents can be turned off, and on again', async ({ page }) => {
  await openExample(page);
  await waitForTools(page);
  const chooseAgents = async (choice: string) => {
    await page.getByRole('button', { name: /49 people$/ }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('group', { name: 'AI agents' }).getByText(choice).click();
    await page.keyboard.press('Escape');
  };
  await chooseAgents('Off');
  await expect.poll(async () => (await listTools(page)).length).toBe(0);
  await page.reload();
  await expect(page.getByRole('button', { name: /49 people$/ })).toBeVisible();
  expect(await listTools(page)).toEqual([]);
  await chooseAgents('Allowed');
  await waitForTools(page);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in the ${colorScheme} theme`, () => {
    test.use({ colorScheme, bypassCSP: true, contextOptions: { reducedMotion: 'reduce' } });

    test('everyone can read what an agent did', async ({ page }) => {
      await openExample(page);
      await waitForTools(page);
      const { startPerson } = (await use(page, 'getTree')) as { startPerson: { id: string } };
      await use(page, 'saveNote', { personId: startPerson.id, text: 'Collects stamps.' });
      await page.getByRole('button', { name: /AI agent/ }).press('Enter');
      await expect(page.getByRole('region', { name: 'AI agent' })).toBeVisible();
      expect(await findProblems(page)).toEqual([]);
      await use(page, 'askForFiles', { purpose: 'compareTrees' });
      await expect(page.getByRole('button', { name: 'Not now' })).toBeVisible();
      expect(await findProblems(page)).toEqual([]);
    });
  });
}
