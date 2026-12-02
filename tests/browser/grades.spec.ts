import { test, expect, type Page } from '@playwright/test';
async function go(page: Page, name: string) { await page.getByRole('navigation', { name: 'Mobile Navigation', exact: true }).getByRole('button', { name, exact: true }).click(); }
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T07:00:00+01:00') });
  await page.goto('/');
});
test('quick lessons use five minute times, automatic duration and category colours; calendar excludes lessons', async ({ page }) => {
  await go(page, 'Stundenplan');
  await page.getByRole('button', { name: 'Lektion hinzufügen', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Fach oder Kategorie').selectOption('other');
  await dialog.getByLabel('Neues Fach').fill('Geschichte');
  await dialog.getByLabel('Beginn').selectOption('07:35');
  await dialog.getByLabel('Anzahl Lektionen').selectOption('2');
  await expect(dialog.locator('.duration-preview')).toContainText('09:05');
  await expect(dialog.getByLabel('Beginn').locator('option')).toHaveCount(288);
  await dialog.getByLabel('Zimmer oder Ort').fill('204');
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Geschichte, 07:35 bis 09:05', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Woche', exact: true }).click();
  await expect(page.locator('.compact-day')).toHaveCount(5);
  await go(page, 'Kalender');
  await expect(page.locator('.month-event')).toHaveCount(0);
  await go(page, 'Home');
  await expect(page.locator('.dashboard-clock')).toHaveText('07:00');
  await expect(page.locator('.up-next')).toContainText('Geschichte');
  await expect(page.locator('.up-next')).toContainText('204');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('notentracker.planner.v1')!));
  expect(saved.categories.find((c: { name: string }) => c.name === 'Geschichte').color).toMatch(/^#[0-9a-f]{6}$/i);
});
test('grades persist, weighted chart and calculators work, dashboard card can be hidden', async ({ page }) => {
  await go(page, 'Noten');
  for (const [name, value, weight] of [['Algebra', '5', '2'], ['Geometrie', '4', '1']]) {
    await page.getByRole('button', { name: 'Note eintragen' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Prüfung / Thema').fill(name);
    await dialog.getByLabel('Note', { exact: true }).fill(value);
    await dialog.getByLabel('Gewichtung').fill(weight);
    await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
  }
  await expect(page.locator('.grade-metrics .sage strong')).toHaveText('4.67');
  await expect(page.getByRole('img', { name: 'Notenverlauf und gewichteter Durchschnitt in zeitlicher Reihenfolge' })).toBeVisible();
  await page.getByRole('button', { name: 'Notenrechner', exact: true }).click();
  await expect(page.locator('.calculator-result output')).toHaveText('5.0000');
  await page.getByRole('button', { name: 'Zielnote', exact: true }).click();
  await page.getByLabel('Gewünschter Durchschnitt').fill('5');
  await expect(page.locator('.calculator-result output')).toHaveText('6.0000');
  await page.getByRole('button', { name: 'Durchschnitt', exact: true }).click();
  await page.getByRole('button', { name: 'Fachnoten laden' }).click();
  await expect(page.locator('.calculator-result output')).toHaveText('4.6667');
  await go(page, 'Home');
  await expect(page.locator('.grade-summary')).toContainText('4.67');
  await go(page, 'Einstellungen');
  await page.getByLabel('Notenübersicht auf Home').uncheck();
  await page.getByLabel('Animationen reduzieren').check();
  await page.reload();
  await expect(page.locator('.grade-summary')).toHaveCount(0);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-reduce-motion', 'true');
  await go(page, 'Noten');
  await expect(page.locator('.grade-list button')).toHaveCount(2);
  await page.locator('.grade-list').getByRole('button', { name: /Geometrie/ }).click();
  await page.getByLabel('Note', { exact: true }).fill('4.5');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.locator('.grade-metrics .sage strong')).toHaveText('4.83');
  await page.locator('.grade-list').getByRole('button', { name: /Geometrie/ }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.locator('.grade-metrics .sage strong')).toHaveText('5.00');
});
