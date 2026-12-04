import {test,expect} from './fixtures';
for(const width of [360,390,1366]) test('Prüfungsentwurf mit Escape bewahren '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'Prüfung hinzufügen',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Thema (optional)').fill('Geometrie');
  await dialog.getByLabel('Datum',{exact:true}).fill('2026-12-07');
  await dialog.getByLabel('Beginn').selectOption('11:05');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button',{name:'Prüfung hinzufügen',exact:true}).click();
  await expect(dialog.getByLabel('Thema (optional)')).toHaveValue('Geometrie');
  await expect(dialog.getByLabel('Datum',{exact:true})).toHaveValue('2026-12-07');
  await expect(dialog.getByLabel('Beginn')).toHaveValue('11:05');
});

test('Wochenagenda öffnet den Tag, Kalender behält Monat und Datum nach Reload', async ({page}) => {
  await page.clock.install({time:new Date('2026-12-01T10:15:00+01:00')});
  await page.goto('/');
  const nav=page.getByRole('navigation',{name:'Mobile Navigation'});
  const go=(name:string)=>nav.getByRole('button',{name,exact:true}).click();
  await go('Kalender');
  await page.getByRole('button',{name:'Monat',exact:true}).click();
  await go('Stundenplan');
  await page.getByRole('button',{name:'Woche',exact:true}).click();
  const day=page.locator('.agenda-day').nth(3);
  await day.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button',{name:'Tag',exact:true})).toHaveAttribute('aria-pressed','true');
  await go('Kalender');
  await expect(page.getByRole('button',{name:'Monat',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.month-day[aria-pressed=true]')).toHaveText(/3/);
  await page.reload();
  await go('Kalender');
  await expect(page.locator('.month-day[aria-pressed=true]')).toHaveText(/3/);
  await go('Stundenplan');
  await expect(page.getByRole('button',{name:'Tag',exact:true})).toHaveAttribute('aria-pressed','true');
});
