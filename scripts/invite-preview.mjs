// Start an independent local Supabase project and the normal Next.js account UI.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = resolve(root, '.tools', 'invite-acceptance');
const config = resolve(work, 'supabase/config.toml');
function cli(args, options = {}) {
  return execFileSync('supabase', args, { cwd: work, encoding: 'utf8', ...options });
}

mkdirSync(work, { recursive: true });
if (process.argv.includes('--stop')) {
  cli(['stop'], { stdio: 'inherit' });
  process.exit(0);
}
if (!existsSync(config)) {
  cli(['init']);
  const settings = readFileSync(config, 'utf8')
    .replace(/^project_id\s*=.*$/m, 'project_id = "notentracker-invite-acceptance"')
    .replace(/^site_url\s*=.*$/m, 'site_url = "http://127.0.0.1:4130"')
    .replace(/^additional_redirect_urls\s*=.*$/m, 'additional_redirect_urls = ["http://127.0.0.1:4130/konto/bestaetigen"]');
  writeFileSync(config, settings);
}
if (!readFileSync(config, 'utf8').includes('project_id = "notentracker-invite-acceptance"')) {
  throw new Error('Das Zielverzeichnis gehört zu einem anderen lokalen Projekt.');
}
const migrations = resolve(work, 'supabase/migrations');
mkdirSync(migrations, {recursive:true});
const files = [
  'migrations/20261201190000_planner.sql',
  'class-planning.sql',
  'class-validation.sql',
  'short-class-codes.sql',
];
for (const [index, file] of files.entries()) {
  copyFileSync(resolve(root, 'supabase', file), resolve(migrations, '2026120400000' + index + '_schema.sql'));
}
console.log('Lokalen Kontodienst und Klassendatenbank starten …');
cli(['start'], {stdio: ['ignore','ignore','inherit']});
const status = JSON.parse(cli(['status','-o','json']));
const api = new URL(status.API_URL);
if (!['127.0.0.1','localhost','[::1]'].includes(api.hostname)) throw new Error('Lokaler API-Endpunkt erwartet.');
const publicKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
if (!publicKey) throw new Error('Lokaler öffentlicher API-Schlüssel fehlt.');
const app = spawnSync(process.execPath, ['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port','4130'], {
  cwd: root, stdio: 'inherit', env: {...process.env, NEXT_PUBLIC_SUPABASE_URL:api.origin, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:publicKey},
});
process.exitCode = app.status ?? 1;
