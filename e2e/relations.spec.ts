import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('a child can be adopted, and the tree shows it', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'People', exact: true }).click();
  await page.getByRole('row', { name: /^Clara Linden/ }).click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('button', { name: 'Fix connections' }).click();
  await page.getByLabel('How Jonas Linden belongs here').selectOption('Adopted');
  await expect(page.locator('app-person-profile app-relatives')).toContainText('Adoptive father');
  await expect(page.getByText('Clara was adopted by Jonas Linden.')).toBeVisible();

  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await expect(page.locator('path.not-by-birth')).toHaveCount(1);
});

test('parents can be uncertain, or not the parents after all', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'People', exact: true }).click();
  await page.getByRole('row', { name: /^Clara Linden/ }).click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('button', { name: 'Fix connections' }).click();
  await page.getByLabel('Are these the parents?').selectOption('Not certain');
  await page.getByLabel('Why do you think so?').fill('No baptism found');
  await page.getByRole('button', { name: 'Done' }).click();
  const family = page.locator('app-person-profile app-relatives');
  await expect(family.locator('app-parent-doubt')).toHaveText(/Uncertain\s*No baptism found/);
  await expect(page.getByText('It is uncertain whether Clara')).toBeVisible();

  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await expect(page.locator('path.uncertain')).toHaveCount(2);
  await expect(page.locator('app-line-legend')).toContainText('Uncertain');

  await page.goBack();
  await page.getByRole('button', { name: 'Fix connections' }).click();
  await page.getByLabel('Are these the parents?').selectOption('No');
  await expect(family.getByRole('heading', { name: 'Not the parents' })).toBeVisible();
  await expect(family.getByRole('heading', { name: 'Parents', exact: true })).toBeHidden();
});

test('a godparent can be added, and leads back to the godchild', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'People', exact: true }).click();
  await page.getByRole('row', { name: /^Clara Linden/ }).click();
  await page.getByRole('link', { name: 'Life story' }).click();
  const profile = page.locator('app-person-profile');
  await profile.getByRole('button', { name: 'Godparent or witness' }).click();
  await page.getByLabel('First names').fill('Ellen');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  const family = profile.locator('app-relatives');
  await expect(family).toContainText('Godparent');
  await family.getByRole('link', { name: /Ellen/ }).click();
  await expect(page.getByRole('heading', { name: 'Ellen', level: 1 })).toBeVisible();
  await expect(family.getByRole('link', { name: /Godchild\s*Clara Linden/ })).toBeVisible();
});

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
