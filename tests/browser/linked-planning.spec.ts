import { test, expect, type Page } from './fixtures';
import { initialData, STORAGE_KEY, type Lesson } from '../../lib/planner';
const base: Lesson = { id: 'math', categoryId: 'subject-0', title: 'Mathematik', weekday: 2, start: '10:00', end: '10:45', room: 'B204', teacher: 'Frau Muster', notes: '' };
async function go(page: Page, name: string) { await page.getByRole('navigation', { name: 'Mobile Navigation', exact: true }).getByRole('button', { name, exact: true }).click(); }
test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date('2026-12-01T10:15:00+01:00') }); });

test('Home starts now and a linked exam appears once, follows its lesson and respects cancellation', async ({ page }) => {
  const data = initialData();
  data.lessons = [base, { ...base, id: 'past', title: 'Vorbei', start: '08:00', end: '08:45' }, { ...base, id: 'future', title: 'Deutsch', categoryId: 'subject-1', start: '11:00', end: '11:45' }];
  await page.addInitScript(({ data, key }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data)); }, { data, key: STORAGE_KEY });
  await page.goto('/');
  await expect(page.locator('.today-card .agenda-entry')).toHaveCount(2);
  await expect(page.locator('.today-card')).not.toContainText('Vorbei');
  await page.getByRole('button', { name: 'Prüfung hinzufügen', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mit Lektion verknüpfen').selectOption('math');
  await expect(dialog.locator('.linked-lesson-preview')).toContainText('B204');
  await expect(dialog.getByLabel('Beginn')).toHaveCount(0);
  await dialog.getByLabel('Thema (optional)').fill('Algebra Test');
  await dialog.getByRole('button', { name: 'Prüfung speichern', exact: true }).click();
  await expect(page.locator('.today-card .agenda-entry')).toHaveCount(2);
  await expect(page.locator('.today-card .agenda-entry').first()).toContainText('Algebra Test');
  await expect(page.locator('.up-next')).toContainText('Algebra Test');
  await go(page, 'Stundenplan');
  await expect(page.locator('.proportional-lesson')).toHaveCount(3);
  await expect(page.locator('.proportional-lesson').filter({ hasText: 'Algebra Test' })).toHaveCount(1);
  // Edit the recurring lesson from next week, then return to this occurrence.
  await page.getByRole('button', { name: 'Woche', exact: true }).click();
  await page.getByRole('button', { name: 'Nächster Zeitraum' }).click();
  await page.getByRole('button', { name: 'Mathematik, 10:00 bis 10:45', exact: true }).click();
  await dialog.getByRole('button', { name: 'Wochenlektion bearbeiten' }).click();
  await dialog.getByLabel('Zimmer oder Ort').fill('C301');
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
  await dialog.getByRole('button', { name: 'Schliessen', exact: true }).click();
  await go(page, 'Home');
  await expect(page.locator('.up-next')).toContainText('C301');
  await page.locator('.today-card .agenda-entry').first().click();
  await dialog.getByRole('button', { name: 'An diesem Tag ausgefallen' }).click();
  await expect(dialog.getByText('Ausgefallen', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Schliessen', exact: true }).click();
  await expect(page.locator('.today-card .agenda-entry')).toHaveCount(1);
  await expect(page.locator('.up-next')).toContainText('Deutsch');
  await page.reload();
  await expect(page.locator('.today-card .agenda-entry')).toHaveCount(1);
  await page.clock.fastForward(95 * 60 * 1000);
  await expect(page.locator('.today-card .agenda-entry')).toHaveCount(0);
});

test('exam date changes clear the link and short lessons have proportional heights with touch details', async ({ page }) => {
  const data = initialData();
  data.lessons = [base, { ...base, id: 'short', title: 'Kurzbesprechung', start: '10:45', end: '10:50' }, { ...base, id: 'double', title: 'Doppellektion', start: '10:50', end: '12:20' }];
  await page.addInitScript(({ data, key }) => localStorage.setItem(key, JSON.stringify(data)), { data, key: STORAGE_KEY });
  await page.goto('/');
  await page.getByRole('button', { name: 'Prüfung hinzufügen', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mit Lektion verknüpfen').selectOption('math');
  await dialog.getByLabel('Datum', { exact: true }).fill('2026-12-02');
  await expect(dialog.getByLabel('Mit Lektion verknüpfen')).toHaveValue('');
  await expect(dialog.getByLabel('Beginn')).toBeVisible();
  await dialog.getByRole('button', { name: 'Entwurf verwerfen', exact: true }).click();
  await go(page, 'Stundenplan');
  const boxes = await page.locator('.proportional-lesson').evaluateAll(elements => elements.map(e => e.getBoundingClientRect().height));
  expect(boxes).toHaveLength(3);
  [45, 5, 90].forEach((expected, index) => expect(boxes[index]).toBeCloseTo(expected, 2));
  await page.getByRole('button', { name: 'Details: Kurzbesprechung', exact: true }).click();
  await expect(dialog.getByText('10:45–10:50', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Schliessen', exact: true }).click();
  await page.screenshot({ path: 'test-results/proportional-day.png', fullPage: true });
  await page.getByRole('button', { name: 'Woche', exact: true }).click();
  await expect(page.locator('.compact-day')).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/proportional-week.png', fullPage: true });
});

test('all subjects and their charts are visible together and tapping a chart opens its grades', async ({ page }) => {
  const data = initialData();
  data.grades = [
    { id: 'g1', categoryId: 'subject-0', title: 'Algebra', value: 5, weight: 1, date: '2026-11-01', notes: '' },
    { id: 'g2', categoryId: 'subject-0', title: 'Geometrie', value: 4, weight: 1, date: '2026-12-01', notes: '' },
    { id: 'g3', categoryId: 'subject-1', title: 'Grammatik', value: 5.5, weight: 1, date: '2026-12-01', notes: 'Gut vorbereitet' },
  ];
  await page.addInitScript(({ data, key }) => localStorage.setItem(key, JSON.stringify(data)), { data, key: STORAGE_KEY });
  await page.goto('/'); await go(page, 'Noten');
  await expect(page.locator('.subject-overview > button')).toHaveCount(5);
  await expect(page.locator('.subject-trend')).toHaveCount(5);
  await expect(page.locator('.grade-chart')).toHaveCount(2);
  await page.getByRole('button', { name: 'Deutsch Verlauf und Details', exact: true }).click();
  await expect(page.getByRole('button', { name: /Grammatik.*5.50/ })).toBeVisible();
  await expect(page.getByText('Gut vorbereitet', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mathematik ansehen', exact: true }).click();
  await expect(page.getByRole('button', { name: /Geometrie.*4.00/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Grammatik.*5.50/ })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/subject-overview.png', fullPage: true });
});
