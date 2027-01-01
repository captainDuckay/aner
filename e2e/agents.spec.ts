import { readFile } from 'node:fs/promises';
import { Page, expect, test } from '@playwright/test';
import type { EditorRequest } from '../src/app/editor/types';
import { findProblems } from './axe';
import { openExample } from './journeys';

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
    });
  });
}
