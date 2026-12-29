import { expect, test } from '@playwright/test';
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
