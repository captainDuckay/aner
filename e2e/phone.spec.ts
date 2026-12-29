import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

interface Spot {
  readonly x: number;
  readonly y: number;
}

const slide = async (page: Page, from: Spot, to: Spot, isReleased = true): Promise<void> => {
  const session = await page.context().newCDPSession(page);
  const steps = 10;
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: readonly Spot[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: [...touchPoints] });
  await touch('touchStart', [from]);
  for (let step = 1; step <= steps; step++) {
    const share = step / steps;
    await touch('touchMove', [
      { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share },
    ]);
  }
  if (isReleased) await touch('touchEnd', []);
};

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

for (const { view, last, tapped } of [
  { view: 'Timeline', last: 'Peder Christensen', tapped: 'Solveig Dahle' },
  { view: 'People', last: 'Peder Christensen', tapped: 'Christen Linden' },
]) {
  test(`a finger scrolls the whole ${view} page, and a tap opens a person`, async ({ page }) => {
    await openExample(page);
    await page.getByRole('link', { name: view, exact: true }).click();
    const row = (name: string) =>
      page.locator('[app-lifeline-row], [app-people-row]').filter({ hasText: name }).first();
    await expect(row('Clara Linden')).toBeInViewport();

    await slide(page, { x: 200, y: 700 }, { x: 200, y: 260 });
    await expect(row('Clara Linden')).not.toBeInViewport();
    for (let tries = 0; tries < 6; tries++) {
      await slide(page, { x: 200, y: 700 }, { x: 200, y: 260 });
    }
    await expect(row(last)).toBeInViewport();
    for (let tries = 0; tries < 6; tries++) {
      await slide(page, { x: 200, y: 300 }, { x: 200, y: 740 });
    }
    await expect(row('Clara Linden')).toBeInViewport();

    await row(tapped).tap();
    await expect(page.getByRole('complementary')).toBeInViewport();
    await expect(row(tapped)).toBeInViewport();
  });
}

test('sliding sideways over the timeline shows who was alive', async ({ page }) => {
  await openExample(page);
  await page.getByRole('link', { name: 'Timeline', exact: true }).click();
  await expect(page.getByText('Slide sideways to see who was alive')).toBeVisible();
  await slide(page, { x: 340, y: 500 }, { x: 200, y: 505 }, false);
  await expect(page.locator('.hint')).toHaveText(/^\d{4} \d+ alive\s*$/);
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
