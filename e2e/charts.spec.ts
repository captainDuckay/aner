import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openExample } from './journeys';

test('a chart is in its place the first time it is painted', async ({ page }) => {
  await openExample(page);
  const firstPlace = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const lookAfterPaint = () => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => {
            const stage = document.querySelector<HTMLElement>('app-fan-chart .stage');
            if (stage) resolve(stage.style.transform);
            else requestAnimationFrame(lookAfterPaint);
          };
          port2.postMessage(undefined);
        };
        requestAnimationFrame(lookAfterPaint);
        location.hash = location.hash.replace(/ancestors|hourglass/, 'fan');
      }),
  );
  expect(firstPlace).toMatch(/^translate\(\d{2,}/);
});

for (const view of ['Ancestors', 'Fan']) {
  test(`the ${view.toLowerCase()} chart can be saved as a picture`, async ({ page }) => {
    await openExample(page);
    await page.getByRole('navigation', { name: 'Kind of chart' }).getByText(view).click();
    const started = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save as a picture' }).click();
    const picture = await started;
    expect(picture.suggestedFilename()).toBe('Clara Linden.png');
    const bytes = await readFile(await picture.path());
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect(bytes.readUInt32BE(16)).toBeGreaterThan(2000);
    expect(bytes.length).toBeGreaterThan(200_000);
  });
}

test('the way to a relative goes over the ancestors they share', async ({ page }) => {
  await openExample(page);
  await page.getByRole('combobox', { name: 'Find a person' }).fill('Karl Linden');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Life story' }).click();
  await expect(page.locator('app-relation-path li')).toHaveText([
    /Christen Linden\s*Great-grandfather/,
    /Marie Thorup\s*Great-grandmother/,
    /Aksel Linden\s*Father’s father/,
    /Jonas Linden\s*Father/,
    /Clara Linden\s*Start person/,
    /Karl Linden\s*Great-uncle/,
  ]);
});
