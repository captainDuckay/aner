import { expect, test } from '@playwright/test';
import { download, nameOf, openExample, readDownload } from './journeys';

test('a step can be done, hidden and brought back', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'Next steps' }).click();

  const question = page.getByRole('heading', { name: 'Who was the mother of Ragna Solberg?' });
  const step = page.getByRole('listitem').filter({ has: question });
  await step.getByRole('button', { name: 'Hide this step' }).click();
  await expect(question).toBeHidden();
  await page.getByRole('button', { name: 'Show them again' }).click();
  await expect(question).toBeVisible();

  await step.getByRole('button', { name: 'Add mother' }).click();
  await page.getByRole('dialog').getByLabel('First names').fill('Marit');
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText('You know 40 ancestors.')).toBeVisible();
});

test('where someone has looked is remembered, and saved with the tree', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'Next steps' }).click();
  const step = page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'Who was the mother of Ragna Solberg?' }),
  });
  await step.getByRole('button', { name: 'Write down where you looked' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('What did you look in?').fill('Church book for Voss, births 1905');
  await dialog.getByLabel('When?').fill('3 December 2026');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(step.getByText('Found nothing.')).toBeVisible();

  const latest = page
    .getByRole('complementary')
    .getByRole('listitem')
    .filter({ hasText: 'Church book for Voss, births 1905' });
  await latest.getByRole('link', { name: 'Ragna Solberg' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ragna Solberg' })).toBeVisible();
  await page
    .getByRole('button', { name: 'Edit the search in Church book for Voss, births 1905' })
    .click();
  await dialog.getByLabel('What did you find?').fill('The page is missing.');
  await dialog.getByRole('button', { name: 'Save' }).click();

  expect(await download(page, 'Download the whole tree')).toContain(
    '1 NOTE Church book for Voss, births 1905\n2 CONT The page is missing.\n2 _ANERSEARCH 3 DEC 2026',
  );
});

test('birthdays this month are shown, and the family in numbers leads to the people', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 0, 2));
  await openExample(page);
  await page.getByRole('link', { name: 'Next steps' }).click();
  await expect(page.getByRole('heading', { name: 'Coming up in the family' })).toBeVisible();

  await page.getByRole('button', { name: /Linden family/ }).click();
  await page.getByRole('link', { name: 'The family in numbers' }).click();
  await expect(page.getByText('1850–1899')).toBeVisible();
  await page.getByRole('link', { name: /Longest life/ }).click();
  await expect(page.getByRole('link', { name: 'Life story' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('The family in numbers');
});

test('the birthdays of the living can be put in a calendar', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'Next steps' }).click();
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Put birthdays in your calendar' }).click();
  const calendar = await started;
  expect(nameOf(calendar)).toBe('Family birthdays.ics');
  expect(await readDownload(calendar)).toContain('SUMMARY:Birthday: Clara Linden (born 1992)');
});
