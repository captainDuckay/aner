import { expect, test } from '@playwright/test';
import { GedcomFile, card, download, openFile, withoutFilePickers } from './journeys';

const twice: GedcomFile = {
  name: 'holm.ged',
  text: [
    '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8',
    '0 @I1@ INDI\n1 NAME Jens /Holm/\n1 SEX M\n1 BIRT\n2 DATE 4 MAR 1868\n1 FAMC @F1@',
    '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1840\n1 FAMS @F1@',
    '0 @I3@ INDI\n1 NAME Ane /Friis/\n1 SEX F\n1 FAMS @F1@\n1 FAMS @F2@',
    '0 @I4@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 BIRT\n2 DATE 7 JUN 1840\n2 PLAC Vejle\n1 OCCU Miller\n1 FAMS @F2@',
    '0 @I5@ INDI\n1 NAME Sara /Holm/\n1 SEX F\n1 BIRT\n2 DATE 1871\n1 FAMC @F2@',
    '0 @I6@ INDI\n1 NAME Jens /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1868\n1 FAMC @F2@',
    '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@',
    '0 @F2@ FAM\n1 HUSB @I4@\n1 WIFE @I3@\n1 CHIL @I5@\n1 CHIL @I6@',
    '0 TRLR\n',
  ].join('\n'),
};

test('people who are in the tree twice become one, with one family', async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
  await openFile(page, twice);
  await page
    .getByRole('button', { name: /Jens Holm/ })
    .first()
    .click();
  await expect(card(page, 'Ane Friis')).toBeVisible();

  await page.getByRole('link', { name: 'Next steps' }).click();
  await page.getByRole('button', { name: /In the tree twice/ }).click();
  const step = page.getByRole('listitem').filter({ hasText: 'Is Hans Holm in the tree twice?' });
  await step.getByRole('button', { name: 'Compare and merge' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('7 Jun 1840, Vejle')).toBeVisible();
  await dialog.getByRole('button', { name: 'Merge', exact: true }).click();
  await expect(page.getByText('Hans Holm is now one person')).toBeVisible();
  await expect(step).toHaveCount(0);

  const gedcom = await download(page, 'Download the whole tree');
  expect(gedcom.match(/ INDI$/gm)).toHaveLength(5);
  expect(gedcom.match(/ FAM$/gm)).toHaveLength(1);
  expect(gedcom).toContain('2 DATE 7 JUN 1840');
  expect(gedcom).toContain('1 OCCU Miller');
});
