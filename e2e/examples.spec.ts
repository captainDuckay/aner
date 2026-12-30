import { expect, test } from '@playwright/test';
import { card, chooseExample } from './journeys';

// Opening it is plain computing: under a second on a laptop, but five on the machines that run this.
const largeOpening = { timeout: 12_000 };

test('a family of 30,000, where cousins married, can be looked around in', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/');
  await chooseExample(page, 'Ravnsmark');
  await expect(card(page, 'Anja Signe Ravnsmark')).toBeVisible(largeOpening);
  await expect(page.getByRole('button', { name: '30,000 people' })).toBeVisible();

  await card(page, 'Anja Signe Ravnsmark').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await expect(page.getByText('Her parents were first cousins.')).toBeVisible();

  await page.getByRole('link', { name: 'Next steps' }).click();
  await expect(page.getByText('8 of 8, 6 people')).toBeVisible();

  await page.reload();
  await expect(page.getByText('8 of 8, 6 people')).toBeVisible(largeOpening);
});

test('a family from a story has its own years, and is not on the map', async ({ page }) => {
  await page.goto('/');
  await chooseExample(page, 'Skywalker');
  await expect(page.getByText('born from 896 BBY to 15 ABY')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    /Skywalker 18 people/,
    /Palpatine 4 people/,
    /Fett 4 people/,
    /Chewbacca 3 people/,
    /Djarin 2 people/,
    /Without a family/,
  ]);

  await page.getByRole('button', { name: /Rey Skywalker/ }).click();
  await expect(card(page, 'Miramir')).toBeVisible();
  await page.getByRole('button', { name: '36 people' }).click();
  await page.getByRole('link', { name: 'Choose who it starts from' }).click();

  await page.getByRole('button', { name: /Anakin Skywalker/ }).click();
  await expect(card(page, 'Luke Skywalker')).toBeVisible();
  await expect(card(page, 'Shmi Skywalker')).toBeVisible();
  await expect(card(page, 'Anakin Skywalker')).toContainText('41 BBY – 4 ABY');

  await page.getByRole('link', { name: 'Places' }).click();
  await expect(page.getByText('None of these places are on the map')).toBeVisible();

  await page.getByRole('combobox', { name: 'Find a person' }).fill('vader');
  await expect(page.getByRole('option')).toContainText(['Darth Vader']);
});

test('someone who was adopted can be shown with either pair of parents', async ({ page }) => {
  await page.goto('/');
  await chooseExample(page, 'Skywalker');
  await page.getByRole('button', { name: /Anakin Skywalker/ }).click();
  await page.getByRole('combobox', { name: 'Find a person' }).fill('Leia Organa');
  await page.keyboard.press('Enter');

  const panel = page.getByRole('complementary');
  const others = panel.getByRole('checkbox', { name: 'Show in the chart: Bail Organa' });
  await others.check();
  await expect(card(page, 'Breha Organa')).toBeVisible();
  await expect(card(page, 'Padmé Amidala')).toBeHidden();
  await expect(page.getByText('Not by birth')).toBeVisible();

  await page
    .getByRole('button', { name: 'Show Anakin Skywalker and Padmé Amidala as the parents' })
    .click();
  await expect(card(page, 'Padmé Amidala')).toBeVisible();
  await expect(card(page, 'Breha Organa')).toBeHidden();
  await expect(others).not.toBeChecked();

  await others.check();
  await expect(card(page, 'Breha Organa')).toBeVisible();
  await others.uncheck();
  await expect(card(page, 'Padmé Amidala')).toBeVisible();
});
