import { expect, test } from '@playwright/test';
import { card, chooseExample } from './journeys';

test('a family of 30,000, where cousins married, is quick to look around in', async ({ page }) => {
  await page.goto('/');
  await chooseExample(page, 'Ravnsmark');
  await expect(card(page, 'Anja Signe Ravnsmark')).toBeVisible();
  await expect(page.getByRole('button', { name: '30,000 people' })).toBeVisible();

  await card(page, 'Anja Signe Ravnsmark').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await expect(page.getByText('Her parents were first cousins.')).toBeVisible();

  await page.getByRole('link', { name: 'Next steps' }).click();
  await expect(page.getByText('8 of 8, 6 people')).toBeVisible();

  await page.reload();
  await expect(page.getByText('8 of 8, 6 people')).toBeVisible();
});

test('a family from a story has its own years, and is not on the map', async ({ page }) => {
  await page.goto('/');
  await chooseExample(page, 'Skywalker');
  await expect(card(page, 'Anakin Skywalker')).toContainText('41 BBY – 4 ABY');

  await page.getByRole('link', { name: 'Places' }).click();
  await expect(page.getByText('None of these places are on the map')).toBeVisible();

  await page.getByRole('combobox', { name: 'Find a person' }).fill('vader');
  await expect(page.getByRole('option')).toContainText(['Darth Vader']);
});
