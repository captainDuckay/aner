import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('two people can be compared, whoever the tree is about', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'People', exact: true }).click();
  await page.getByRole('row', { name: /Aksel Linden/ }).click();
  await page.getByRole('link', { name: 'Life story' }).click();
  const relation = page.locator('app-relation-path');
  await expect(relation.getByRole('listitem')).toHaveText([/Clara/, /Jonas/, /Aksel/]);

  const seeFrom = async (name: string) => {
    await relation.getByRole('button', { name: 'Seen from someone else' }).click();
    await relation.getByRole('searchbox').fill(name);
    await relation.getByRole('button', { name }).click();
  };
  await seeFrom('Karl Linden');
  await expect(relation).toContainText('Seen from Karl Linden: Brother');
  await seeFrom('Moira Keane');
  await expect(relation).toContainText('Father of Jonas Linden');
  await seeFrom('Patrick Keane');
  await expect(relation).toContainText('Both are ancestors of Clara Linden.');

  await relation.getByRole('button', { name: 'Back to Clara Linden' }).click();
  await expect(relation.getByRole('listitem')).toHaveText([/Clara/, /Jonas/, /Aksel/]);
});
