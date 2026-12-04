import { test, expect, type Page } from './fixtures';
import { initialData, STORAGE_KEY } from '../../lib/planner';
async function go(page: Page, name: string) { await page.getByRole('navigation', { name: 'Mobile Navigation', exact: true }).getByRole('button', { name, exact: true }).click(); }
test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date('2026-12-01T10:15:00+01:00') }); });
test('Empty weekdays share 06:00 to 17:00 and holidays persist', async ({ page }) => {
  await page.goto('/'); await go(page, 'Stundenplan');
  await page.getByRole('button', { name: 'Woche', exact: true }).click();
  await expect(page.locator('.week-agenda .agenda-day')).toHaveCount(5);
  await expect(page.locator('.lesson-track')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', {name:'Stundenplan verwalten'}).click();
  await page.getByText('Ausnahmen & Schuljahr', { exact: true }).click();
  await page.getByRole('button', { name: 'Ferien', exact: true }).click();
  const dialog = page.getByRole('dialog', {name:'Unterrichtsfreie Zeit'});
  await dialog.getByLabel('Bezeichnung').fill('Winterferien');
  await dialog.getByLabel('Von').fill('2026-12-01');
  await dialog.getByLabel('Bis einschliesslich').fill('2026-12-05');
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('dialog', {name:'Stundenplan verwalten'}).getByRole('button',{name:'Schliessen'}).click();
  await expect(page.locator('.day-status').filter({ hasText: 'Winterferien' })).toHaveCount(4);
  await page.reload(); await go(page, 'Stundenplan');
  await expect(page.locator('.day-status').first()).toContainText('Winterferien');
});
test('Private calendar events are opt in for the personal timetable', async ({ page }) => {
  await page.goto('/'); await go(page, 'Kalender');
  await page.getByRole('button',{name:'Eintrag hinzufügen'}).click();
  await page.getByRole('button',{name:'Privater Termin', exact:true}).click();
  await expect(page.getByRole('dialog').getByLabel('Zimmer oder Ort')).not.toBeVisible();
  await page.getByLabel('Bezeichnung', {exact:true}).fill('Privater Termin');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.locator('.month-agenda')).toContainText('Privater Termin');
  await go(page, 'Stundenplan'); await expect(page.locator('.proportional-lesson')).toHaveCount(0);
  await go(page, 'Einstellungen'); await page.getByText('Kalender & Sichtbarkeit', { exact: true }).click();
  await page.getByLabel('Private Termine auch im eigenen Stundenplan anzeigen').check();
  await go(page, 'Stundenplan'); await expect(page.locator('.proportional-lesson')).toContainText('Privater Termin');
});
test('A dated room change leaves the weekly structure intact and a trip can replace a school day', async ({ page }) => {
  const data = initialData();
  data.lessons = [{ id:'lesson', categoryId:'subject-0', title:'Mathematik', weekday:2, start:'10:00', end:'10:45', teacher:'', room:'A', notes:'' }];
  await page.addInitScript(({ data, key }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data)); }, { data, key:STORAGE_KEY });
  await page.goto('/'); await go(page,'Stundenplan');
  await page.getByRole('button',{name:'Mathematik, 10:00 bis 10:45',exact:true}).click();
  await page.getByRole('button',{name:'Nur diesen Tag ändern'}).click();
  await page.getByLabel('Zimmer oder Ort').fill('B');
  await page.getByRole('button',{name:'Speichern',exact:true}).click();
  await expect(page.getByRole('dialog').getByText('B',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Schliessen',exact:true}).click();
  await page.getByRole('button', {name:'Stundenplan verwalten'}).click();
  await page.getByText('Ausnahmen & Schuljahr',{exact:true}).click();
  await page.getByRole('button',{name:'Ausflug / Sonderlektion'}).click();
  await page.getByLabel('Bezeichnung', {exact:true}).fill('Klassenausflug');
  await page.getByLabel('Regulären Unterricht an diesem Tag ausfallen lassen').check();
  await page.getByRole('button',{name:'Speichern',exact:true}).click();
  await expect(page.locator('.day-status')).toContainText('Klassenausflug');
  await page.getByText('1 ausgefallene Einträge').click();
  await expect(page.locator('.compact-day details .agenda-entry')).toContainText('Ausgefallen');
  await page.getByRole('button',{name:'Woche',exact:true}).click();
  await page.getByRole('button',{name:'Nächster Zeitraum'}).click();
  await page.getByRole('button',{name:'Mathematik, 10:00 bis 10:45',exact:true}).click();
  await expect(page.getByRole('dialog').getByText('A',{exact:true})).toBeVisible();
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
  expect(stored.lessons[0].room).toBe('A'); expect(stored.overrides[0].room).toBe('B');
});
test('Class viewer switches scope and cannot edit structure; personal data never enters class writes', async ({ page }) => {
  const own = initialData(), shared = initialData();
  own.appointments = [{ id:'private', categoryId:'subject-0', title:'Privat', date:'2026-12-01', start:'09:00', end:'09:45', teacher:'', room:'', notes:'Private Notiz', kind:'event' }];
  shared.lessons = [{ id:'lesson', categoryId:'subject-0', title:'Klassenmathe', weekday:2, start:'10:00', end:'10:45', teacher:'', room:'A', notes:'' }];
  await page.addInitScript(({ own, key }) => { localStorage.setItem(key,JSON.stringify(own)); sessionStorage.setItem('notentracker.auth.session',JSON.stringify({ access_token:'test-only',expires_at:9999999999,user:{id:'viewer',email:'viewer@example.invalid'} })); }, { own, key:STORAGE_KEY });
  const writes: any[] = [];
  await page.route('https://accounts.example.invalid/**', async route => {
    const url = route.request().url();
    if (url.includes('planner_classes')) return route.fulfill({ json:[{id:'class1',name:'TBZ',owner_id:'owner',revision:1,plan:shared}] });
    if (url.includes('planner_members')) return route.fulfill({ json:[{class_id:'class1',role:'viewer'}] });
    const body = route.request().postDataJSON(); writes.push(body);
    return route.fulfill({ json:{revision:2,plan:body.payload.plan} });
  });
  await page.goto('/'); await go(page,'Stundenplan');
  await expect(page.getByLabel('Plan auswählen').locator('option')).toHaveCount(2);
  await page.getByLabel('Plan auswählen').selectOption('class1');
  await expect(page.getByRole('button',{name:'Lektion hinzufügen',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Klassenmathe, 10:00 bis 10:45',exact:true}).click();
  await expect(page.getByRole('button',{name:'Wochenlektion bearbeiten'})).toHaveCount(0);
  await page.getByRole('button',{name:'An diesem Tag ausgefallen'}).click();
  await expect(page.getByRole('dialog').getByText('Ausgefallen',{exact:true})).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(JSON.stringify(writes)).not.toContain('Private Notiz');
  expect(writes[0].payload.plan).not.toHaveProperty('grades');
  expect(writes[0].payload.plan).not.toHaveProperty('preferences');
  await page.getByRole('button',{name:'Schliessen',exact:true}).click();
  await page.getByRole('button',{name:'Klassenprüfung hinzufügen'}).click();
  await expect(page.getByLabel('Fach oder Kategorie').locator('option[value="other"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Entwurf verwerfen',exact:true}).click();
  await page.getByLabel('Plan auswählen').selectOption('personal');
  await expect(page.getByRole('button',{name:'Lektion hinzufügen',exact:true}).first()).toBeVisible();
  await go(page,'Kalender'); await expect(page.locator('.month-agenda')).toContainText('Privat');
});

test('Konto aus der App öffnen und zwischen Anmeldung und Registrierung wechseln', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', {name:'Konto', exact:true}).click();
  await expect(page.getByRole('button', {name:'Jetzt anmelden'})).toBeVisible();
  await expect(page.getByLabel('Passwort')).toHaveAttribute('autocomplete', 'current-password');
  await page.getByRole('button', {name:'Registrieren'}).click();
  await expect(page.getByLabel('Anzeigename')).toBeVisible();
  await expect(page.getByRole('link', {name:/E-Mail bestätigen/})).toHaveAttribute('href', '/konto/bestaetigen');
});

test('Kalender und Stundenplan verwenden dieselbe Klassenlektion und dasselbe Speicherziel', async ({page}) => {
  const personal = initialData(), shared = initialData();
  const lesson = {id:'same-id',categoryId:'subject-1',title:'Klassenlektion',weekday:2,start:'13:05',end:'13:15',teacher:'',room:'K201',notes:''};
  shared.lessons=[lesson];
  personal.lessons=[{...lesson,title:'Privatlektion',room:'Privatzimmer'}];
  await page.addInitScript(({personal,key}) => {
    localStorage.setItem(key,JSON.stringify(personal));
    sessionStorage.setItem('notentracker.auth.session',JSON.stringify({access_token:'fixture',expires_at:9999999999,user:{id:'viewer',email:'viewer@example.invalid'}}));
  },{personal,key:STORAGE_KEY});
  const writes: typeof shared[] = [];
  await page.route('https://accounts.example.invalid/**',async route => {
    const url=route.request().url();
    if (url.includes('planner_classes')) return route.fulfill({json:[{id:'group',name:'Testklasse',owner_id:'owner',revision:1+writes.length,plan:writes.at(-1) || shared}]});
    if (url.includes('planner_members')) return route.fulfill({json:[{class_id:'group',role:'viewer'}]});
    const body=route.request().postDataJSON();
    expect(body.cid).toBe('group');
    writes.push(body.payload.plan);
    return route.fulfill({json:{revision:2,plan:body.payload.plan}});
  });
  await page.goto('/'); await go(page,'Kalender');
  async function calendarExam(){
    await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();
    await page.getByRole('button',{name:'Prüfung',exact:true}).click();
  }
  await calendarExam();
  const plans=page.getByLabel('Prüfung eintragen in'), links=page.getByLabel('Mit Lektion verknüpfen');
  await expect(links).toContainText('Privatlektion');
  await plans.selectOption('group');
  await expect(links).toContainText('Klassenlektion');
  await expect(links).not.toContainText('Privatlektion');
  await links.selectOption('same-id');
  await expect(page.locator('.linked-lesson-preview')).toContainText('K201');
  await page.getByLabel('Datum',{exact:true}).fill('2026-12-02');
  await expect(links).toHaveValue('');
  await expect(links).not.toContainText('Klassenlektion');
  await page.getByLabel('Datum',{exact:true}).fill('2026-12-01');
  await links.selectOption('same-id');
  await page.getByRole('dialog').getByText('Mehr',{exact:true}).click();
  await page.getByLabel('Notizen').fill('Kapitel drei');
  await page.getByRole('button',{name:'Prüfung speichern'}).click();
  expect(writes[0].appointments[0]).toMatchObject({lessonId:'same-id',room:'K201',date:'2026-12-01'});
  expect(JSON.stringify(writes)).not.toContain('Privatzimmer');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).appointments.length,STORAGE_KEY)).toBe(0);
  await calendarExam(); await plans.selectOption('group'); await links.selectOption('same-id');
  await expect(page.getByRole('dialog',{name:'Prüfung',exact:true})).toContainText('K201');
  await expect(page.getByRole('button',{name:'Bearbeiten',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Schliessen',exact:true}).click();
  await expect(page.locator('.scope-role')).toBeVisible();
  await expect(page.locator('.scope-help')).toContainText('Wochenlektionen');
  await page.getByRole('button',{name:'Woche',exact:true}).click();
  const week=page.locator('.whole-week');
  expect(await week.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(390);
  await week.getByRole('button',{name:'Tagesansicht 1. Dezember 2026'}).click();
  await page.locator('.proportional-lesson').click();
  await expect(page.getByRole('dialog',{name:'Prüfung',exact:true})).toContainText('K201');
  await expect(page.getByRole('dialog')).toContainText('Kapitel drei');
  await page.reload();
  await expect(page.getByLabel('Plan auswählen')).toHaveValue('group');
  await expect(page.locator('.proportional-lesson')).toHaveCount(1);
  await page.locator('.proportional-lesson').click();
  await expect(page.getByRole('dialog')).toContainText('Kapitel drei');
  expect(writes).toHaveLength(1);
});

for (const failure of ['offline', 'lost acknowledgement', 'conflict']) {
  test('Klassenentwurf erneut speichern bei ' + failure, async ({page}) => {
    let plan = initialData(), revision = 1;
    const ids: string[] = [];
    await page.addInitScript(() => sessionStorage.setItem('notentracker.auth.session', JSON.stringify({
      access_token:'fixture', expires_at:9999999999, user:{id:'viewer',email:'viewer@example.invalid'}
    })));
    await page.route('https://accounts.example.invalid/**', async route => {
      const url = route.request().url();
      if (url.includes('planner_classes')) return route.fulfill({json:[{id:'group',name:'Testklasse',owner_id:'owner',revision,plan}]});
      if (url.includes('planner_members')) return route.fulfill({json:[{class_id:'group',role:'viewer'}]});
      const payload = route.request().postDataJSON().payload;
      ids.push(payload.plan.appointments[0].id);
      if (ids.length === 1 && failure === 'offline') return route.abort();
      if (ids.length === 1 && failure === 'conflict') {
        revision++;
        return route.fulfill({status:409,json:{message:'Versionskonflikt'}});
      }
      expect(payload.revision).toBe(revision);
      plan = payload.plan;
      revision++;
      if (ids.length === 1 && failure === 'lost acknowledgement') return route.abort();
      return route.fulfill({json:{revision,plan}});
    });
    await page.goto('/'); await go(page,'Kalender');
    await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();
    await page.getByRole('button',{name:'Prüfung',exact:true}).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByLabel('Thema (optional)').fill('Geometrie');
    await dialog.getByLabel('Beginn').fill('11:05');
    await dialog.getByLabel('Prüfung eintragen in').selectOption('group');
    await expect(dialog.getByLabel('Beginn')).toHaveValue('11:05');
    const save=dialog.getByRole('button',{name:'Prüfung speichern'});
    await save.click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog.getByLabel('Thema (optional)')).toHaveValue('Geometrie');
    await save.click();
    await expect(dialog).toHaveCount(0);
    expect(plan.appointments).toHaveLength(1);
    expect(new Set(ids).size).toBe(1);
  });
}

for (const width of [360,1366]) test('Klassenwahl und Entwurf nach Reload bleiben kontogebunden '+width, async ({page}) => {
  await page.setViewportSize({width,height:844});
  const openSchedule = () => page.getByRole('navigation',{name:width>700 ? 'Hauptnavigation' : 'Mobile Navigation',exact:true}).getByRole('button',{name:'Stundenplan',exact:true}).click();
  const sessionKey='notentracker.auth.session';
  const shared=initialData();
  let member=true, writes=0;
  await page.route('https://accounts.example.invalid/**', async route => {
    if (route.request().method()==='POST') writes++;
    const classes=route.request().url().includes('planner_classes');
    return route.fulfill({json:member ? (classes
      ? [{id:'group',name:'Testklasse',owner_id:'owner',revision:2,plan:shared}]
      : [{class_id:'group',role:'viewer'}]) : []});
  });
  await page.goto('/');
  async function signInAs(id:string) {
    await page.evaluate(({id,sessionKey})=>sessionStorage.setItem(sessionKey,JSON.stringify({
      access_token:'fixture',expires_at:9999999999,user:{id,email:id+'@example.invalid'}
    })),{id,sessionKey});
    await page.reload();
  }
  await signInAs('first'); await openSchedule();
  const plan=page.getByLabel('Plan auswählen');
  await plan.selectOption('group');
  await page.reload();
  await expect(plan).toHaveValue('group');
  await page.getByRole('button',{name:'Klassenprüfung hinzufügen'}).click();
  await page.getByLabel('Thema (optional)').fill('Nur Konto eins');
  await page.reload();
  await expect(page.getByLabel('Thema (optional)')).toHaveValue('Nur Konto eins');
  expect(writes).toBe(0);
  await signInAs('second');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openSchedule(); await expect(plan).toHaveValue('personal');
  await signInAs('first');
  await page.getByRole('button',{name:'Entwurf verwerfen'}).click();
  member=false;
  await page.reload(); await openSchedule();
  await expect(plan).toHaveValue('personal');
  await expect(page.getByRole('status')).toContainText('frühere Klasse');
  expect(writes).toBe(0);
});
