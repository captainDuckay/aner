import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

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
