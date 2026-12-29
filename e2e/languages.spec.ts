import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const savingTakesAtMostMs = 30_000;

const openTreeMenu = (page: Page): Promise<void> =>
  page.getByRole('button', { name: /49 (people|personer)$/ }).click();

test('a tree changes language on the spot, and remembers it', async ({ page, context }) => {
  test.setTimeout(savingTakesAtMostMs * 2);
  await openExample(page);
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByRole('cell', { name: '14 May 1992' })).toBeVisible();
  const loaded = page.waitForEvent('load', { timeout: 1000 }).catch(() => 'never');

  await openTreeMenu(page);
  await page.getByRole('button', { name: 'Dansk' }).click();
  await expect(page.getByRole('cell', { name: '14. maj 1992' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Næste skridt' })).toBeVisible();
  await expect(page).toHaveTitle('Personer · Aner');
  await expect(page.locator('html')).toHaveAttribute('lang', 'da');
  expect(await loaded).toBe('never');

  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), {
      timeout: savingTakesAtMostMs,
    })
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('cell', { name: '14. maj 1992' })).toBeVisible();

  await openTreeMenu(page);
  await page.getByRole('link', { name: 'Alle dine træer' }).click();
  await expect(page).toHaveURL('/da/');
  await page.reload();
  await page.getByRole('link', { name: 'Prøv et eksempel' }).click();
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await page.goto('/#/');
  await expect(page).toHaveURL('/da/');
  await expect(page.getByRole('heading', { name: 'Dit træ', exact: true })).toBeVisible();
});

test.describe('in a Danish browser', () => {
  test.use({ locale: 'da-DK' });

  test('the site starts in Danish, until English is chosen', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/da/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Dit slægtstræ, i dine hænder',
    );

    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your family tree, kept by you',
    );

    await page.reload();
    await expect(page).toHaveURL('/');
    await page.getByRole('link', { name: 'Start from scratch' }).click();
    await expect(page).toHaveURL('/#/start');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Start with yourself' })).toBeVisible();
  });

  test('the pages to read stay in the language they are read in', async ({ page }) => {
    await page.goto('/free-archives/');
    await page.getByRole('link', { name: 'Dansk' }).click();
    await expect(page).toHaveURL('/da/free-archives/');
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL('/free-archives/');
    await page.getByRole('link', { name: 'Aner', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
