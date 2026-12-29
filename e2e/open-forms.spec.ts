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
