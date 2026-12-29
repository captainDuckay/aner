import { expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('no page is wider than the screen', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  for (const name of ['Tree', 'Timeline', 'People', 'Next steps']) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await page.getByRole('link', { name, exact: true }).click();
  }
});

test('relatives can be added one after another, without waiting for the message', async ({
  page,
}) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.locator('app-add-relatives').getByRole('button', { name: 'Child' }).click();
  await page.getByRole('textbox', { name: 'First names' }).fill('Otto');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const message = await page.getByText('Added Otto').boundingBox();
  const buttons = await page.locator('app-add-relatives').boundingBox();
  expect(message && buttons && message.y + message.height < buttons.y).toBe(true);
});
