import { expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('two fingers zoom the tree', async ({ page, context }) => {
  await openExample(page);
  const zoom = page.locator('app-pan-zoom').getByText('80%');
  await expect(zoom).toBeVisible();

  const session = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: readonly number[]) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: xs.map((x, id) => ({ x, y: 620, id })),
    });
  await touch('touchStart', [150, 240]);
  await touch('touchMove', [120, 270]);
  await touch('touchMove', [105, 285]);
  await touch('touchEnd', []);
  await expect(page.locator('app-pan-zoom').getByText('160%')).toBeVisible();
});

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
