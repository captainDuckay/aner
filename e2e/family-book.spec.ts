import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('a tree becomes a book, with or without the living', async ({ page }) => {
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

  await page.getByRole('checkbox', { name: 'Leave out living people' }).check();
  await expect(page.locator('article')).not.toContainText('Clara Linden');
  await expect(page.locator('[app-book-person]').first()).toHaveText(/^\s*1\s*Living Linden\s*$/);
  await expect(grandfather).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});
