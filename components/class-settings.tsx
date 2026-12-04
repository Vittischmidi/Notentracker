'use client';
import { useEffect, useState } from 'react';
import { initialData } from '../lib/planner';
import { sharedFields, type ClassConnection, type Member } from '../lib/class-client';
export function ClassSettings({ cloud, openClass }: { cloud: ClassConnection; openClass: (id: string) => void }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [name, setName] = useState(''), [displayName, setDisplayName] = useState(''), [code, setCode] = useState('');
  const [signup, setSignup] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [roster, setRoster] = useState<{ id: string; code: string; members: Member[] } | null>(null);
  useEffect(() => { setRoster(null); setDisplayName(cloud.session?.user.user_metadata?.display_name || ''); }, [cloud.session?.user.id, cloud.session?.user.user_metadata?.display_name]);
  async function run(work: () => Promise<void>) { setBusy(true); setMessage(''); try { await work(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Aktion fehlgeschlagen.'); } finally { setBusy(false); } }
  async function members(id: string) { const result = await cloud.action('members', id); setRoster({ id, ...result }); }
  if (!cloud.authReady) return <p>Dein Konto wird geladen …</p>;
  return <div className="account-content">
    {!cloud.session ? <article className="card account-auth"><h2>{signup ? 'Dein Konto erstellen' : 'Du bist nicht angemeldet'}</h2><p className="hint">Melde dich an, um Klassen beizutreten und gemeinsam zu planen.</p>
      <div className="segmented auth-tabs"><button type="button" aria-pressed={!signup} onClick={() => { setSignup(false); setMessage(''); }}>Anmelden</button><button type="button" aria-pressed={signup} onClick={() => { setSignup(true); setMessage(''); }}>Registrieren</button></div>
      <form className="entry-form" onSubmit={e => { e.preventDefault(); void run(async () => { setMessage(await cloud.authenticate(email, password, signup, displayName)); setPassword(''); }); }}>
        {signup && <label>Anzeigename<input required maxLength={60} autoComplete="nickname" value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>}
        <label>E-Mail<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Passwort<input required type="password" minLength={signup ? 6 : 1} autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} />{signup && <small className="hint">Mindestens 6 Zeichen. Ein längeres Passwort schützt dein Konto besser.</small>}</label>
        {signup && <p className="hint">Eine E-Mail gehört zu genau einem Konto. Nach der Registrierung bestätigst du deine Adresse per E-Mail.</p>}
        <button className="primary" disabled={busy}>{signup ? 'Konto erstellen' : 'Jetzt anmelden'}</button>
        <a href="/konto/bestaetigen">E-Mail bestätigen oder neuen Link anfordern</a>
      </form></article> : <>
      <article className="card account-profile"><span className="avatar">{(cloud.session.user.user_metadata?.display_name || cloud.session.user.email).slice(0, 1).toUpperCase()}</span><div><h2>{cloud.session.user.user_metadata?.display_name || 'Mein Konto'}</h2><p>{cloud.session.user.email}</p></div><button disabled={busy} onClick={() => void run(async () => { setRoster(null); await cloud.logout(); })}>Abmelden</button></article>
      <article className="card"><div className="section-title"><h2>Meine Klassen</h2><button disabled={busy} onClick={() => void run(cloud.refresh)}>Aktualisieren</button></div>
        <p className="hint">Klassenpläne sind gemeinsam. Dein persönlicher Kalender und deine Noten bleiben auf diesem Gerät und werden nie mit der Klasse geteilt.</p>
        {cloud.classes.length === 0 && <p className="hint">Du bist noch in keiner Klasse.</p>}
        {cloud.classes.map(c => <div className="period-row" key={c.id}><span><strong>{c.name}</strong><small>{c.role === 'editor' ? 'Editor' : 'Zuschauer'}</small></span><div className="button-row"><button onClick={() => openClass(c.id)}>Stundenplan öffnen</button>{c.role === 'editor' && <button disabled={busy} onClick={() => void run(() => members(c.id))}>Mitglieder & Einladung</button>}{c.owner_id !== cloud.session?.user.id && <button disabled={busy} onClick={() => void run(async () => { await cloud.action('leave', c.id); setRoster(null); await cloud.refresh(); })}>Verlassen</button>}</div></div>)}
        <label className="membership-name">Anzeigename für neue Klassen<input required maxLength={60} value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>
        <details><summary>Einer Klasse beitreten</summary><form className="entry-form" onSubmit={e => { e.preventDefault(); void run(async () => { const result = await cloud.action('join', null, { code: code.trim(), display_name: displayName }); setCode(''); await cloud.refresh(); openClass(result.id); }); }}><label>Klassencode<input className="invite-code" required pattern="[a-zA-Z]{5}|[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}" autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABCDE" value={code} onChange={e => setCode(e.target.value.trim())} /></label><p className="hint">Neue Codes haben fünf Buchstaben. Frühere UUID-Einladungen bleiben bis zur Erneuerung gültig. Du startest als Zuschauer und kannst Prüfungen und Ausfälle ergänzen.</p><button disabled={busy || !displayName.trim()} className="primary">Beitreten</button></form></details>
        <details><summary>Klasse erstellen</summary><form className="entry-form" onSubmit={e => { e.preventDefault(); void run(async () => { const c = await cloud.action('create', null, { name, display_name: displayName, plan: sharedFields(initialData()) }); setName(''); await cloud.refresh(); await members(c.id); }); }}><label>Klassenname<input required maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label><p className="hint">Du bist Editor der neuen Klasse. Dein privater Plan bleibt erhalten.</p><button disabled={busy || !displayName.trim()} className="primary">Klasse erstellen</button></form></details>
      </article>
      {roster && <article className="card entry-form"><h2>Mitglieder & Einladung</h2><label>Klassencode<input className="invite-code" readOnly value={roster.code} /></label><button disabled={busy} onClick={() => void run(async () => { await navigator.clipboard.writeText(roster.code); setMessage('Klassencode kopiert.'); })}>Code kopieren</button><details><summary>Einladungscode erneuern</summary><p className="hint">Der bisherige Code funktioniert danach nicht mehr. Bestehende Mitglieder bleiben in der Klasse.</p><button disabled={busy} onClick={() => void run(async () => { await cloud.action('rotate', roster.id); await members(roster.id); })}>Neuen Code erzeugen</button></details>{roster.members.map(m => <label key={m.user_id}>{m.display_name}<select disabled={busy || cloud.classes.find(c => c.id === roster.id)?.owner_id === m.user_id} value={m.role} onChange={e => { const role = e.target.value; void run(async () => { await cloud.action('role', roster.id, { user_id: m.user_id, role }); await members(roster.id); await cloud.refresh(); }); }}><option value="viewer">Zuschauer</option><option value="editor">Editor</option></select></label>)}</article>}
    </>}
    {(message || cloud.error) && <p role="status" className="account-message">{message || cloud.error}</p>}
  </div>;
}
