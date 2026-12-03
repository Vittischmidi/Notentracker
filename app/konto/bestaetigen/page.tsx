'use client';
import { useEffect, useRef, useState } from 'react';
import { apiRequest, pendingEmailKey, resendConfirmation, storeSession } from '../../../lib/auth-client';
export default function ConfirmationPage() {
  const once = useRef(false);
  const [email, setEmail] = useState(''), [status, setStatus] = useState('Öffne den Bestätigungslink in deiner E-Mail.'), [done, setDone] = useState(false), [busy, setBusy] = useState(false), [cooldown, setCooldown] = useState(false);
  useEffect(() => {
    if (once.current) return; once.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const access = hash.get('access_token'), refresh = hash.get('refresh_token');
    window.history.replaceState(null, '', '/konto/bestaetigen');
    setEmail(sessionStorage.getItem(pendingEmailKey) || '');
    if (hash.get('error') || query.get('error')) { setStatus('Dieser Bestätigungslink ist abgelaufen oder ungültig. Fordere unten einen neuen Link an.'); return; }
    if (!access || !refresh) return;
    setBusy(true); setStatus('Deine E-Mail wird bestätigt …');
    void apiRequest('/auth/v1/user', undefined, access).then(user => {
      storeSession({ access_token: access, refresh_token: refresh, expires_in: Number(hash.get('expires_in')) || 3600, user });
      setDone(true); setStatus('Deine E-Mail ist bestätigt. Du bist jetzt angemeldet.');
    }).catch(() => setStatus('Dieser Link konnte nicht bestätigt werden. Melde dich an oder fordere einen neuen Link an.')).finally(() => setBusy(false));
  }, []);
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(false), 60000); return () => clearTimeout(timer); }, [cooldown]);
  return <main className="auth-page"><a className="auth-brand" href="/">Notentracker</a><article className="card"><h1>{done ? 'Willkommen' : 'E-Mail bestätigen'}</h1><p role="status" className="hint">{status}</p>
    {!done && <form className="entry-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await resendConfirmation(email); setCooldown(true); setStatus('Wenn eine Bestätigung aussteht, wurde ein neuer Link versendet. Prüfe auch den Spamordner.'); } catch (err) { setStatus(err instanceof Error ? err.message : 'Versand fehlgeschlagen.'); } finally { setBusy(false); } }}><label>E-Mail<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label><button disabled={busy || cooldown}>{cooldown ? 'Bitte eine Minute warten' : 'Bestätigungslink erneut senden'}</button></form>}
    <a className="primary auth-link" href="/konto">{done ? 'Zu meinem Konto' : 'Zur Anmeldung'}</a></article></main>;
}
