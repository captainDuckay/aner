import { expect, test } from '@playwright/test';
import { download, openExample } from './journeys';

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

  const latest = page.getByRole('complementary').getByRole('listitem').first();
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
