import { Page, expect, test } from '@playwright/test';
import { openExample } from './journeys';

const [light, dark] = ['rgb(241, 244, 243)', 'rgb(18, 22, 21)'];

const canvas = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

const firstPaint = async (page: Page): Promise<string> => {
  await page.addInitScript(() => {
    const firstCanvas = new Promise((resolve) => {
      requestAnimationFrame(() => resolve(getComputedStyle(document.documentElement).colorScheme));
    });
    Object.assign(window, { firstCanvas });
  });
  await page.reload();
  return page.evaluate(() => (window as unknown as { firstCanvas: Promise<string> }).firstCanvas);
};

test.use({ colorScheme: 'light' });

test('the chosen appearance is there on every page, from the first moment', async ({ page }) => {
  await page.goto('/');
  expect(await canvas(page)).toBe(light);
  await page.getByRole('button', { name: 'Settings' }).press('Enter');
  await expect(page.getByRole('radio', { name: 'Same as the device' })).toBeChecked();
  await page.getByText('Dark').click();
  expect(await canvas(page)).toBe(dark);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
  expect(await firstPaint(page)).toBe('dark');
  await expect(page.locator('meta[name=theme-color][media=all]')).toHaveAttribute(
    'content',
    '#121615',
  );

  await page.goto('/free-archives/');
  expect(await canvas(page)).toBe(dark);

  await openExample(page);
  expect(await canvas(page)).toBe(dark);
  await page.emulateMedia({ media: 'print' });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
    'light',
  );
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: /49 people$/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await page.getByText('Same as the device').click();
  expect(await canvas(page)).toBe(light);
});
