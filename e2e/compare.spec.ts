import { expect, test } from '@playwright/test';
import { choose, download, openFile, smallFile, withoutFilePickers } from './journeys';

const cousinsFile = {
  name: 'cousin.ged',
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(`0 HEAD
0 @P1@ INDI
1 NAME Nora /Berg/
1 SEX F
1 BIRT
2 DATE 4 JUN 1988
2 PLAC Bergen, Norway
1 FAMC @X1@
0 @P2@ INDI
1 NAME Emil /Berg/
1 SEX M
1 BIRT
2 DATE 12 MAY 1903
1 DEAT
2 DATE 1980
1 FAMS @X1@
1 FAMC @X2@
0 @P3@ INDI
1 NAME Oskar /Berg/
1 SEX M
1 FAMS @X2@
0 @P4@ INDI
1 NAME Inga /Lie/
1 SEX F
1 FAMS @X2@
1 FAMC @X3@
0 @P5@ INDI
1 NAME Lars /Lie/
1 SEX M
1 FAMS @X3@
0 @X1@ FAM
1 HUSB @P2@
1 CHIL @P1@
0 @X2@ FAM
1 HUSB @P3@
1 WIFE @P4@
1 CHIL @P2@
0 @X3@ FAM
1 HUSB @P5@
1 CHIL @P4@
0 TRLR
`),
};

test.beforeEach(async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
  await openFile(page, smallFile);
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await page.getByRole('button', { name: /2 people$/ }).click();
  await page.getByRole('link', { name: 'Compare with another tree' }).click();
  await choose(page, 'Choose a file', cousinsFile);
  await expect(page.getByRole('heading', { name: 'Compared with Cousin' })).toBeVisible();
});

test('takes people and details from a file someone sent', async ({ page }) => {
  const entry = page.locator('li[app-branch-entry]');
  await expect(entry).toContainText('Father of Emil Berg');
  await entry.getByRole('button', { name: 'Only Oskar and Inga' }).click();
  await expect(entry).toContainText('Father of Inga Lie');
  await entry.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByRole('button', { name: 'New details 3' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Add all 3 details' }).click();
  await expect(page.getByText('There is nothing in this file that your tree')).toBeVisible();

  const text = await download(page, 'Download the whole tree');
  expect(text).toContain('1 _COLOUR green');
  expect(text).toContain('2 DATE 12 MAY 1903');
  expect(text).toContain('2 PLAC Bergen, Norway');
  expect(text.match(/^0 @\w+@ INDI/gm)).toHaveLength(5);
});

test('undoes what was taken', async ({ page }) => {
  await page.getByRole('button', { name: 'Add all 3', exact: true }).click();
  await expect(page.getByText('5 people', { exact: true })).toBeVisible();
  await page.getByLabel('Undo').click();
  await expect(page.getByText('2 people', { exact: true })).toBeVisible();
  await expect(page.locator('li[app-branch-entry]')).toContainText('Oskar Berg');
});
