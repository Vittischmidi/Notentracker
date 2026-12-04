import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { test, expect } from './fixtures';
import { initialData } from '../../lib/planner';

const owner = '00000000-0000-4000-8000-000000000011';
const viewer = '00000000-0000-4000-8000-000000000012';
const plan = {categories: initialData().categories, lessons: [], appointments: [], cancellations: [], periods: [], semesters: [], overrides: []};
async function setup() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema private;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
    grant usage on schema auth,private to authenticated;`);
  await db.query('insert into auth.users values ($1),($2)', [owner,viewer]);
  await db.exec(await readFile('supabase/class-planning.sql','utf8'));
  return db;
}
async function action(db: PGlite, user: string, name: string, cid: string|null, payload: object = {}) {
  return db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
    const result = await tx.query<{value: Record<string, string>}>('select public.planner_action($1,$2,$3) as value',[name,cid,JSON.stringify(payload)]);
    return result.rows[0].value;
  });
}
const migrate = () => readFile('supabase/short-class-codes.sql','utf8');

test('UUID survives migration, retires on rotation; limits survive rejection and migration', async () => {
  const db = await setup();
  try {
    const before = await action(db,owner,'create',null,{name:'Legacy fixture',display_name:'Owner',plan});
    await db.exec(await migrate());
    await db.exec(await migrate());
    expect((await action(db,owner,'members',before.id)).code).toBe(before.invite_code);
    const join = (code:string) => action(db,viewer,'join',null,{code,display_name:'Viewer'});
    expect((await join('  '+before.invite_code.toUpperCase()+' ')).id).toBe(before.id);
    await action(db,owner,'rotate',before.id);
    const replacement = (await action(db,owner,'members',before.id)).code;
    expect(replacement).toMatch(/^[A-Z]{5}$/);
    expect((await join(before.invite_code)).error).toBe('Ungültiger Klassencode.');
    expect((await join('invalid')).error).toBe('Ungültiger Klassencode.');
    await db.query('update private.planner_join_limits set attempts=5 where user_id=$1',[viewer]);
    expect((await join(replacement)).error).toContain('15 Minuten');
    expect((await db.query<{attempts:number}>('select attempts from private.planner_join_limits where user_id=$1',[viewer])).rows[0].attempts).toBe(6);
    await db.exec("update private.planner_join_limits set window_start=now()-interval '16 minutes'");
    expect((await join(replacement.toLowerCase())).id).toBe(before.id);
    expect((await db.query('select role from public.planner_members order by user_id')).rows).toEqual([{role:'editor'},{role:'viewer'}]);
  } finally { await db.close(); }
});

test('an occupied candidate is retried without changing its class', async () => {
  const db = await setup();
  try {
    await db.exec(await migrate());
    // Deterministic draws in this disposable database only.
    await db.exec(`create sequence private.fixture_draw;
      create or replace function private.draw_planner_code() returns text language sql volatile
      as $$select case when nextval('private.fixture_draw') <= 2 then 'ABCDE' else 'FGHIJ' end$$;`);
    const create = (name:string) => action(db,owner,'create',null,{name,display_name:'Owner',plan});
    const first = await create('First'), second = await create('Second');
    expect(first.invite_code).toBe('ABCDE');
    expect(second.invite_code).toBe('FGHIJ');
    expect((await action(db,owner,'members',first.id)).code).toBe('ABCDE');
    await expect(create('Exhausted fixture')).rejects.toThrow(/kein Einladungscode/);
    expect((await db.query('select id from public.planner_classes')).rows).toHaveLength(2);
  } finally { await db.close(); }
});

test('mobile account creates, copies, joins and rotates a database-issued invitation', async ({context}) => {
  test.setTimeout(60000);
  const db = await setup();
  const pages = [];
  try {
    await db.exec(await migrate());
    await context.grantPermissions(['clipboard-read','clipboard-write']);
    for (const user of [owner,viewer]) {
      const page = await context.newPage();
      pages.push(page);
      await page.addInitScript(({user}) => sessionStorage.setItem('notentracker.auth.session',JSON.stringify({access_token:'fixture',expires_at:9999999999,user:{id:user,email:'user@example.invalid',user_metadata:{display_name:'Testperson'}}})),{user});
      await page.route('https://accounts.example.invalid/**',async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/planner_action')) {
          const {action:name,cid,payload} = route.request().postDataJSON();
          return route.fulfill({json:await action(db,user,name,cid,payload)});
        }
        const rows = path.endsWith('/planner_members')
          ? await db.query('select class_id,role from public.planner_members where user_id=$1',[user])
          : await db.query('select c.id,c.name,c.owner_id,c.plan,c.revision from public.planner_classes c join public.planner_members m on m.class_id=c.id where m.user_id=$1',[user]);
        await route.fulfill({json:rows.rows});
      });
    }
    const [a,b] = pages;
    for (const page of [a,b]) { await page.goto('/'); await page.getByRole('button',{name:'Konto',exact:true}).click(); }
    await a.getByText('Klasse erstellen',{exact:true}).first().click();
    await a.getByLabel('Klassenname').fill('Testklasse');
    await a.getByRole('button',{name:'Klasse erstellen'}).click();
    const shown = a.locator('input[readonly].invite-code');
    await expect(shown).toHaveValue(/^[A-Z]{5}$/);
    await a.getByRole('button',{name:'Code kopieren'}).click();
    const code = await a.evaluate(()=>navigator.clipboard.readText());
    expect(code).toBe(await shown.inputValue());
    await b.getByText('Einer Klasse beitreten',{exact:true}).click();
    const input=b.getByLabel('Klassencode');
    await input.fill('  00000000-0000-4000-8000-000000000099  ');
    expect(await input.evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(true);
    await input.fill('  '+code.toLowerCase()+'  ');
    await b.getByRole('button',{name:'Beitreten',exact:true}).click();
    await expect(b.locator('.scope-role')).toHaveText('Zuschauer');
    await a.getByText('Einladungscode erneuern',{exact:true}).click();
    await a.getByRole('button',{name:'Neuen Code erzeugen'}).click();
    await expect(shown).not.toHaveValue(code);
    await expect(shown).toHaveValue(/^[A-Z]{5}$/);
  } finally { for (const page of pages) await page.close(); await db.close(); }
});
