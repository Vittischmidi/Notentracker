import { test, expect, type Page } from '@playwright/test';
import { initialData, STORAGE_KEY } from '../../lib/planner';

async function navigate(page: Page, name: string) {
  const nav = page.viewportSize()!.width <= 700 ? 'Mobile Navigation' : 'Hauptnavigation';
  await page.getByRole('navigation', { name: nav, exact: true }).getByRole('button', { name, exact: true }).click();
}
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:15:00+01:00') });
});

test('mobile lesson, dated cancellation, exam editing and persistence', async ({ page }) => {
  await page.goto('/');
  await navigate(page, 'Stundenplan');
  await page.getByRole('button', { name: 'Lektion hinzufügen', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Thema (optional)').fill('Mathematik Bruchrechnen');
  await dialog.getByLabel('Wochentag').selectOption('2');
  await dialog.getByLabel('Beginn').selectOption('10:00');
  await dialog.getByLabel('Lehrperson').fill('Frau Muster');
  await dialog.getByLabel('Zimmer oder Ort').fill('B204');
  await dialog.getByLabel('Notizen').fill('Buch und Taschenrechner mitnehmen.');
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.week-picker button')).toHaveCount(5);
  await expect(page.locator('[aria-label="Aktuelle Zeit 10:15"]')).toHaveCount(1);
  await expect(page.locator('[aria-label="Aktuelle Zeit 10:15"]')).toHaveAttribute('aria-label', 'Aktuelle Zeit 10:15');
  await page.getByRole('button', { name: 'Mathematik Bruchrechnen, 10:00 bis 10:45', exact: true }).click();
  await expect(dialog.getByText('Frau Muster', { exact: true })).toBeVisible();
  await expect(dialog.getByText('B204', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'An diesem Tag ausgefallen' }).click();
  await expect(dialog.getByText('Ausgefallen', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Schliessen', exact: true }).click();
  await page.getByRole('button', { name: 'Woche', exact: true }).click();
  await page.getByRole('button', { name: 'Nächster Zeitraum' }).click();
  await expect(page.getByRole('button', { name: 'Mathematik Bruchrechnen, 10:00 bis 10:45', exact: true })).toBeVisible();
  await expect(page.locator('[aria-label="Aktuelle Zeit 10:15"]')).toHaveCount(0);
  await navigate(page, 'Kalender');
  await page.getByRole('button', { name: 'Monat', exact: true }).click();
  await page.getByRole('button', { name: 'Prüfung hinzufügen', exact: true }).first().click();
  await dialog.getByLabel('Thema (optional)').fill('Bruchrechnen Test');
  await dialog.getByLabel('Beginn').selectOption('11:00');
  await dialog.getByLabel('Ende', { exact: true }).selectOption('11:45');
  await dialog.getByRole('button', { name: 'Prüfung speichern', exact: true }).click();
  await page.locator('.month-agenda').getByRole('button', { name: /Bruchrechnen Test/ }).click();
  await dialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
  await dialog.getByLabel('Zimmer oder Ort').fill('A105');
  await dialog.getByRole('button', { name: 'Prüfung speichern', exact: true }).click();
  await expect(dialog.getByText('A105', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Schliessen', exact: true }).click();
  await page.reload();
  await expect(page.locator('.up-next')).toContainText('Mathematik Bruchrechnen');
  const savedExam = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).appointments[0], STORAGE_KEY);
  expect(savedExam).toMatchObject({date:'2026-12-08', title:'Bruchrechnen Test', room:'A105'});
  await navigate(page, 'Kalender');
  for (const mode of ['Tag', 'Woche', 'Monat']) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    await expect(page.getByRole('button', { name: mode, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
  expect(stored.lessons).toHaveLength(1);
  expect(stored.cancellations).toEqual([{ lessonId: stored.lessons[0].id, date: '2026-12-01' }]);
  expect(stored.appointments[0].room).toBe('A105');
});

test('categories, theme, class preview and backup round trip', async ({ page }) => {
  await page.goto('/');
  await navigate(page, 'Einstellungen');
  await page.getByRole('button', { name: 'Dunkel', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Kategorie hinzufügen' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill('Freizeit');
  await dialog.getByLabel('Farbe', { exact: true }).fill('#c25285');
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Freizeit', exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sicherung exportieren' }).click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":99}') });
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(backupPath!);
  await dialog.getByRole('button', { name: 'Ersetzen und importieren' }).click();
  await expect(page.getByText('Sicherung wiederhergestellt.', { exact: true })).toBeVisible();
  await navigate(page, 'Stundenplan');
  await page.locator('.class-link').click();
  await dialog.getByLabel('Klassenname auf diesem Gerät').fill('Sek 2a');
  await expect(dialog.getByRole('button', { name: /Einladung teilen/ })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Klassenname speichern' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await navigate(page, 'Stundenplan');
  await expect(page.locator('.class-link')).toContainText('Sek 2a');
});

for (const width of [320, 390, 820, 1366]) {
  test(`layout and overlapping events at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 1000 ? 768 : 844 });
    const data = initialData();
    for (let weekday = 1; weekday <= 5; weekday++) {
      data.lessons.push({ id: `lesson-${weekday}`, categoryId: `subject-${weekday - 1}`, title: 'Eine ausführliche Lektion mit einem sehr langen Titel zum Testen', weekday, start: '10:00', end: '11:00', teacher: 'Frau Beispiel mit einem langen Namen', room: 'Schulhaus B, Raum 204', notes: '' });
    }
    data.appointments.push({ id: 'exam', categoryId: 'subject-2', title: 'Englischprüfung mit einem ausführlichen Titel', date: '2026-12-01', start: '10:15', end: '11:15', kind: 'exam', teacher: '', room: 'A105', notes: '' });
    data.appointments.push({ ...data.appointments[0], id: 'exam-2', title: 'Zweite Prüfung', start: '10:30', end: '11:30' });
    await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), { key: STORAGE_KEY, data });
    await page.goto('/');
    for (const name of ['Home', 'Stundenplan', 'Kalender', 'Noten', 'Einstellungen']) {
      await navigate(page, name);
      await page.waitForTimeout(250);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width <= 700) {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        const box = await page.locator('.bottom-nav').boundingBox();
        expect(Math.round(box!.y + box!.height)).toBe(844);
      }
      await page.screenshot({ path: `test-results/${name}-${width}.png`, fullPage: true });
    }
    await navigate(page, 'Kalender');
    await page.getByRole('button', { name: 'Tag', exact: true }).click();
    const blocks = page.locator('.time-event');
    await expect(blocks).toHaveCount(2);
    const a = (await blocks.nth(0).boundingBox())!;
    const b = (await blocks.nth(1).boundingBox())!;
    expect(a.x + a.width).toBeLessThanOrEqual(b.x);
    await expect(page.locator('[aria-label="Aktuelle Zeit 10:15"]')).toHaveCount(1);
    await page.screenshot({ path: `test-results/Tag-${width}.png`, fullPage: true });
  });
}

test('storage failure keeps the entered lesson and displays an error', async ({ page }) => {
  await page.goto('/');
  await navigate(page, 'Stundenplan');
  await page.getByRole('button', { name: 'Lektion hinzufügen', exact: true }).first().click();
  await page.getByLabel('Thema (optional)').fill('Bleibt erhalten');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; });
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Gerätespeicher ist voll');
  await expect(page.getByLabel('Thema (optional)')).toHaveValue('Bleibt erhalten');
});

test('copying a lesson preserves the original and creates a new weekday', async ({ page }) => {
  const data = initialData();
  data.lessons.push({ id: 'original', categoryId: 'subject-0', title: 'Mathematik', weekday: 2, start: '10:00', end: '10:45', teacher: 'Frau Muster', room: 'B204', notes: 'Buch' });
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), { key: STORAGE_KEY, data });
  await page.goto('/');
  await navigate(page, 'Stundenplan');
  await page.getByRole('button', { name: 'Mathematik, 10:00 bis 10:45', exact: true }).click();
  await page.getByRole('button', { name: 'Als neuen Eintrag übernehmen' }).click();
  await expect(page.getByLabel('Lehrperson')).toHaveValue('Frau Muster');
  await page.getByLabel('Wochentag').selectOption('4');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
  expect(saved.lessons).toHaveLength(2);
  expect(saved.lessons[0]).toEqual(data.lessons[0]);
  expect(saved.lessons[1].weekday).toBe(4);
  expect(saved.lessons[1].id).not.toBe('original');
});
