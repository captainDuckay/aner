import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const openNoteForm = async (page: Page): Promise<void> => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('button', { name: 'Write a note' }).click();
};

test('what was typed comes back after a form is closed by accident', async ({ page }) => {
  await openNoteForm(page);
  const text = page.getByRole('dialog').getByRole('textbox');
  await text.fill('She kept bees.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Closed without saving.')).toBeVisible();

  await page.getByRole('button', { name: 'Open again' }).click();
  await expect(text).toHaveValue('She kept bees.');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('app-person-profile').getByText('She kept bees.')).toBeVisible();
});

test('back closes the open form, and leaves the page only after that', async ({ page }) => {
  await openNoteForm(page);
  const story = page.url();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(story);
  await expect(page.getByText('Closed without saving.')).toBeHidden();

  await page.goBack();
  await expect(card(page, 'Clara Linden')).toBeVisible();
});

test('the page stays where it is while the panel beside it leaves', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.evaluate(() => {
    const places = new Set<number>();
    const look = (): void => {
      const story = document.querySelector('app-person-profile h1');
      if (story) places.add(Math.round(story.getBoundingClientRect().x));
      document.body.dataset['places'] = `${places.size}`;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('link', { name: 'Life story' }).click();
  await expect(page.getByRole('button', { name: 'Write a note' })).toBeVisible();
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-places', '1');
});

test('a tree can be started and grown with the keyboard alone', async ({ page }) => {
  await page.goto('/#/start');
  await page.getByLabel('Your first names').focus();
  await page.keyboard.type('Mona');
  await expect(page.getByRole('button', { name: 'Show my tree' })).toBeEnabled();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Add father' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('First names')).toBeFocused();

  await page.keyboard.type('Otto');
  await expect(page.locator('dialog [type=submit]')).toBeEnabled();
  await page.keyboard.press('Enter');

  await expect(card(page, 'Otto')).toBeFocused();
});
