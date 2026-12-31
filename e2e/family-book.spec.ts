import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('a tree becomes a book, with or without those who are private', async ({ page }) => {
  await openExample(page);
  await page.getByRole('button', { name: /49 people$/ }).click();
  await page.getByRole('link', { name: 'Family book' }).click();
  await expect(page.getByRole('heading', { name: 'The ancestors of Clara Linden' })).toBeVisible();
  const grandfather = page.locator('[app-book-person]', { hasText: 'Aksel Linden' }).first();
  await expect(grandfather).toContainText('Ribe');
  await expect(
    page.getByRole('heading', { name: 'Great-grandparents', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Fewer generations' }).click({ clickCount: 4 });
  await expect(page.getByRole('heading', { name: 'Great-grandparents', exact: true })).toBeHidden();

  await page.getByRole('checkbox', { name: 'Leave out private people' }).check();
  await expect(page.locator('article')).not.toContainText('Clara Linden');
  await expect(page.locator('article > header h2')).toHaveText('Family book');
  await expect(page.locator('[app-book-person]').first()).toHaveText(/^\s*1\s*Private person\s*$/);
  await expect(grandfather).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('a book of descendants begins with whoever you choose', async ({ page }) => {
  await openExample(page);
  await page.getByRole('button', { name: /49 people$/ }).click();
  await page.getByRole('link', { name: 'Family book' }).click();
  await page
    .getByRole('navigation', { name: 'Who is in the book' })
    .getByRole('link', { name: 'Descendants' })
    .click();
  await page.getByRole('button', { name: 'Begin with someone else' }).click();
  await page.getByRole('button', { name: /Christen Linden.*Great-grandfather/ }).click();
  await expect(
    page.getByRole('heading', { name: 'The descendants of Christen Linden and Marie Thorup' }),
  ).toBeVisible();
  await expect(page.locator('[app-book-person]', { hasText: 'Ida Linden Falk' }).last()).toHaveText(
    /^\s*1\.2\.2\.1\.1\s*Ida Linden Falk/,
  );
});
