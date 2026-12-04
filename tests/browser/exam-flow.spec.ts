import { test, expect, type Page } from './fixtures';
import { initialData, STORAGE_KEY } from '../../lib/planner';

async function navigate(page: Page, name: string) {
  const nav = page.viewportSize()!.width <= 700 ? 'Mobile Navigation' : 'Hauptnavigation';
  await page.getByRole('navigation', {name: nav, exact: true}).getByRole('button', { name, exact: true }).click();
}

for (const width of [390, 1366]) {
  test.describe('Vorschau ' + width, () => {
    test.use({ viewport: {width, height: 844}, hasTouch: width === 390 });
    for (const count of [10, 11]) test(count + ' parallele Lektionen, Prüfung aus den Lektionsdetails', async ({page}) => {
      const data = initialData();
      data.lessons = Array.from({length: count}, (_, i) => ({
        id: 'lesson-' + i, categoryId: 'subject-1', title: 'Deutsch ' + i, weekday: 2,
        start: '13:15', end: '14:00', teacher: '', room: '', notes: '',
      }));
      await page.clock.install({time: new Date('2026-12-01T09:00:00+01:00')});
      await page.addInitScript(({data, key}) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data)); }, {data, key: STORAGE_KEY});
      await page.goto('/');
      await navigate(page, 'Stundenplan');
      await page.getByText(count + ' Einträge anzeigen').click();
      const list = page.locator('.compact-day details');
      await expect(list.getByRole('button')).toHaveCount(count);
      for (const button of await list.getByRole('button').all()) {
        await button.click();
        await expect(page.getByRole('dialog')).toContainText('13:15–14:00');
        await page.getByRole('button', {name:'Schliessen', exact:true}).click();
      }
      await list.getByRole('button',{name:/Deutsch 0/}).click();
      const action = page.getByRole('button', {name:'Prüfung eintragen', exact:true});
      if (width === 390) await action.tap(); else await action.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel('Datum', {exact:true})).toHaveValue('2026-12-01');
      await expect(dialog.locator('.linked-lesson-preview')).toContainText('13:15');
      const save = dialog.getByRole('button', {name:'Prüfung speichern'});
      if (width === 390) await save.tap(); else await save.click();
      await expect(dialog).toHaveCount(0);
      const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
      expect(stored.appointments[0]).toMatchObject({categoryId:'subject-1', date:'2026-12-01', lessonId:'lesson-0', start:'13:15', end:'14:00'});
    });
  });
}
for (const operation of ['ändern','löschen']) test('Veralteten Notenentwurf erhalten nach ' + operation, async ({context, page}) => {
  const data = initialData();
  data.grades = [{id:'grade-a',categoryId:'subject-0',title:'Testnote',date:'2026-12-01',value:4,weight:1,notes:''}];
  await context.addInitScript(({data,key}) => { if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data)); }, {data,key:STORAGE_KEY});
  const other = await context.newPage();
  for (const tab of [page,other]) {
    await tab.goto('/');
    await navigate(tab,'Noten');
    await tab.getByRole('button',{name:'Mathematik Verlauf und Details'}).click();
    await tab.getByRole('button',{name:/Testnote/}).click();
  }
  await page.getByLabel('Notizen').fill('Entwurf A');
  if (operation === 'ändern') {
    await other.getByLabel('Notizen').fill('Neu B');
    await other.getByRole('button',{name:'Speichern',exact:true}).click();
  } else {
    await other.getByRole('button',{name:'Löschen',exact:true}).click();
    await other.getByRole('button',{name:'Endgültig löschen'}).click();
  }
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Speichern',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Notizen')).toHaveValue('Entwurf A');
  const grades = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).grades, STORAGE_KEY);
  if (operation === 'ändern') expect(grades[0].notes).toBe('Neu B'); else expect(grades).toHaveLength(0);
});

test('Kalender übernimmt den Samstag bei Kopf- und Tagesaktionen in allen Ansichten', async ({ page }) => {
  await page.clock.install({time:new Date('2026-12-01T09:00:00+01:00')});
  await page.goto('/');
  await navigate(page,'Kalender');
  await page.getByRole('button',{name:'5. Dezember 2026, 0 Einträge',exact:true}).click();
  const dialog = page.getByRole('dialog');
  for (const mode of ['Monat','Tag','Woche']) {
    await page.getByRole('button',{name:mode,exact:true}).click();
    const dayAction = mode === 'Monat' ? 'Eintrag am ausgewählten Tag hinzufügen' : 'Eintrag hinzufügen am 5. Dezember 2026';
    for (const action of [page.locator('.top-add'), page.getByRole('button',{name:dayAction,exact:true})]) {
      await action.click();
      if (await dialog.getByRole('button',{name:'Prüfung',exact:true}).count()) await dialog.getByRole('button',{name:'Prüfung',exact:true}).click();
      await expect(dialog.getByLabel('Datum',{exact:true})).toHaveValue('2026-12-05');
      await expect(dialog.getByLabel('Mit Lektion verknüpfen')).toHaveValue('');
      await dialog.getByRole('button',{name:'Entwurf verwerfen'}).click();
    }
  }
  await page.locator('.top-add').click();
  await dialog.getByRole('button',{name:'Prüfung',exact:true}).click();
  await dialog.getByLabel('Fach oder Kategorie').selectOption('subject-1');
  await dialog.getByLabel('Thema (optional)').fill('Grammatik');
  await dialog.getByText('Mehr', {exact:true}).click();
  await dialog.getByLabel('Notizen').fill('Kapitel zwei');
  await dialog.getByRole('button',{name:'Prüfung speichern'}).click();
  await expect(dialog).toHaveCount(0);
  const rows = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).appointments, STORAGE_KEY);
  expect(rows[0]).toMatchObject({date:'2026-12-05',categoryId:'subject-1',title:'Grammatik',notes:'Kapitel zwei'});
  expect(rows[0]).not.toHaveProperty('lessonId');
});
