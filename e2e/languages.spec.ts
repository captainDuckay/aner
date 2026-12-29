import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const savingTakesAtMostMs = 30_000;

const openSettings = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: /49 (people|personer)$/ }).click();
  await page.getByRole('button', { name: /^(Settings|Indstillinger)$/ }).click();
};

test('a tree changes language on the spot, and remembers it', async ({ page, context }) => {
  test.setTimeout(savingTakesAtMostMs * 2);
  await openExample(page);
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByRole('cell', { name: '14 May 1992' })).toBeVisible();
  const loaded = page.waitForEvent('load', { timeout: 1000 }).catch(() => 'never');

  await openSettings(page);
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();
  await page.getByText('Dansk').click();
  await expect(page.getByRole('heading', { name: 'Indstillinger' })).toBeVisible();
  await page.getByRole('button', { name: 'Luk' }).click();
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

  await page.getByRole('button', { name: /49 personer$/ }).click();
  await page.getByRole('link', { name: 'Alle dine træer' }).click();
  await expect(page).toHaveURL('/');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dit træ', exact: true })).toBeVisible();
  await page.goto('/da/#/example');
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await expect(page).toHaveURL(/\/\/[^/]+\/#\/tree\//);
});

test('a page to read changes language where it is', async ({ page }) => {
  await page.goto('/free-archives/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Dansk').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Gratis arkiver/);
  await expect(page).toHaveURL('/free-archives/');
  await expect(page).toHaveTitle(/^Gratis arkiver/);

  await page.getByRole('link', { name: 'Aner', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'da');
  await page.goto('/does/not/exist');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Siden findes ikke');
});

test.describe('in a Danish browser', () => {
  test.use({ locale: 'da-DK' });

  test('the site starts in Danish, until English is chosen', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    await page.goto('/');
    await expect(page).toHaveURL('/');
    await expect(page).toHaveTitle('Gratis stamtræ i din browser, uden konto · Aner');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Dit slægtstræ, i dine hænder',
    );
    await expect(page.getByRole('link', { name: 'Flyt dit træ' })).toBeVisible();

    await page.getByRole('button', { name: 'Indstillinger' }).click();
    await expect(page.getByRole('radio', { name: 'Dansk' })).toBeChecked();
    await page.getByText('English').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your family tree, kept by you',
    );

    await page.reload();
    await page.getByRole('link', { name: 'Start from scratch' }).click();
    await expect(page).toHaveURL('/#/start');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Start with yourself' })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('a former Danish address leads to the page, also to a place in it', async ({ page }) => {
    await page.goto('/da/move-your-tree/#geni');
    await expect(page).toHaveURL('/move-your-tree/#geni');
    await expect(page.locator('html')).toHaveAttribute('lang', 'da');
    await expect(page.locator('#geni')).toBeInViewport();
    await page.goto('/da/');
    await expect(page).toHaveURL('/');
  });

  test('a page that cannot be fetched in Danish is shown in English', async ({ page }) => {
    await page.route('**/pages/**', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your family tree, kept by you',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
