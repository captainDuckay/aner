import { readFile } from 'node:fs/promises';
import { APIRequestContext, Download, Page, expect } from '@playwright/test';

export interface GedcomFile {
  readonly name: string;
  readonly text: string;
}

export const listPages = async (request: APIRequestContext): Promise<string[]> => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  return [...sitemap.matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map(([, path = '']) => path);
};

export const smallFile: GedcomFile = {
  name: '2026-01-31-berg-family.ged',
  text: [
    '0 HEAD',
    '1 SOUR OTHERPROGRAM',
    '1 GEDC',
    '2 VERS 5.5.1',
    '1 CHAR UTF-8',
    '0 @I1@ INDI',
    '1 NAME Nora /Berg/',
    '1 SEX F',
    '1 BIRT',
    '2 DATE 4 JUN 1988',
    '1 _COLOUR green',
    '1 FAMC @F1@',
    '0 @I2@ INDI',
    '1 NAME Emil /Berg/',
    '1 SEX M',
    '1 BIRT',
    '2 DATE ABT 1902',
    '1 DEAT Y',
    '1 FAMS @F1@',
    '0 @F1@ FAM',
    '1 HUSB @I2@',
    '1 CHIL @I1@',
    '0 TRLR',
    '',
  ].join('\n'),
};

export const withoutFilePickers = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    Reflect.deleteProperty(window, 'showOpenFilePicker');
    Reflect.deleteProperty(window, 'showSaveFilePicker');
  });

export const choose = async (
  page: Page,
  button: string,
  files: Parameters<Page['setInputFiles']>[1],
): Promise<void> => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).first().click();
  await (await chooser).setFiles(files);
};

export const openFile = (page: Page, { name, text }: GedcomFile): Promise<void> =>
  choose(page, 'Open a GEDCOM file', {
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text),
  });

export const chooseExample = async (page: Page, family: string): Promise<void> => {
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.locator('#examples').getByRole('link', { name: family }).click();
};

export const openExample = async (page: Page): Promise<void> => {
  await page.goto('/');
  await chooseExample(page, 'Linden');
  await expect(card(page, 'Clara Linden')).toBeVisible();
};

export const card = (page: Page, name: string) =>
  page.getByRole('button', { name }).and(page.locator('[app-person-card]'));

export const download = async (page: Page, item: string): Promise<string> => {
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: /people?$|person$/ }).click();
  await page.locator('#tree-menu').getByRole('button', { name: item }).click();
  return readDownload(await started);
};

// WebKit on Linux writes spaces in a file name as underscores.
export const nameOf = (file: Download): string => file.suggestedFilename().replaceAll('_', ' ');

export const readDownload = async (file: Download): Promise<string> =>
  readFile(await file.path(), 'utf8');
