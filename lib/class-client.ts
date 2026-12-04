'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { initialData, validateData, type PlannerData } from './planner';
import { apiRequest as request, confirmationUrl, pendingEmailKey, sessionKey, storeSession, type Session } from './auth-client';
export type SharedClass = { id: string; name: string; owner_id: string; revision: number; plan: PlannerData; role: 'editor' | 'viewer' };
export type Member = { user_id: string; display_name: string; role: 'editor' | 'viewer' };
export function sharedFields(data: PlannerData) {
  const { categories, lessons, appointments, cancellations, periods, semesters, overrides } = data;
  return { categories, lessons, appointments, cancellations, periods, semesters, overrides };
}
export function useClasses() {
  const [session, setSession] = useState<Session | null>(null);
  const [classesReady, setClassesReady] = useState(false);
  const [classes, setClasses] = useState<SharedClass[]>([]);
  const [error, setError] = useState('');
  const epoch = useRef(0);
  const currentSession = useRef<Session | null>(null);
  const renewal = useRef<Promise<Session> | null>(null);
  const [authReady, setAuthReady] = useState(false);
  function changeSession(next: Session | null) { epoch.current++; currentSession.current = next; setSession(next); setClassesReady(false); setClasses([]); }
  useEffect(() => {
    try { const raw = sessionStorage.getItem(sessionKey); if (raw) { const s = JSON.parse(raw); if (s.expires_at > Date.now() / 1000 || s.refresh_token) changeSession(s); else sessionStorage.removeItem(sessionKey); } } catch { setError('Die Anmeldung konnte nicht wiederhergestellt werden.'); } finally { setAuthReady(true); }
  }, []);
  const validSession = useCallback(async () => {
    const s = currentSession.current, generation = epoch.current;
    if (!s) throw new Error('Bitte anmelden.');
    if (s.expires_at > Date.now() / 1000 + 60) return s;
    if (!s.refresh_token) throw new Error('Bitte erneut anmelden.');
    if (!renewal.current) renewal.current = request('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token }).then(response => {
      if (generation !== epoch.current) throw new Error('Die Anmeldung wurde inzwischen geändert.');
      const next = storeSession(response); currentSession.current = next; setSession(next); return next;
    }).finally(() => { renewal.current = null; });
    return renewal.current;
  }, []);
  const refresh = useCallback(async () => {
    const s = currentSession.current, generation = epoch.current;
    if (!s) return;
    try {
      const active = await validSession();
      const [plans, memberships] = await Promise.all([request('/rest/v1/planner_classes?select=id,name,owner_id,plan,revision', undefined, active.access_token), request('/rest/v1/planner_members?select=class_id,role', undefined, active.access_token)]);
      const next: SharedClass[] = plans.map((c: SharedClass) => ({ ...c, role: memberships.find((m: { class_id: string }) => m.class_id === c.id)?.role || 'viewer', plan: validateData({ ...initialData(), ...c.plan, className: c.name }) }));
      if (generation === epoch.current) {
        setClasses(previous => next.map((item: SharedClass) => {
          const existing = previous.find(c => c.id === item.id);
          return existing && existing.revision > item.revision ? { ...item, revision: existing.revision, plan: existing.plan } : item;
        }));
        setClassesReady(true); setError('');
        return next;
      }
    } catch (e) { if (generation === epoch.current) setError(e instanceof Error ? e.message : 'Klassen konnten nicht geladen werden.'); }
  }, [validSession]);
  useEffect(() => { if (!session) return; void refresh(); const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 30000); return () => clearInterval(timer); }, [session, refresh]);
  async function authenticate(email: string, password: string, signup: boolean, displayName = '') {
    email = email.trim().toLowerCase();
    if (signup && (!displayName.trim() || password.length < 6)) throw new Error('Bitte Anzeigename und ein Passwort mit mindestens 6 Zeichen eingeben.');
    const response = await request(signup ? '/auth/v1/signup?redirect_to=' + encodeURIComponent(confirmationUrl()) : '/auth/v1/token?grant_type=password', { email, password, ...(signup ? { data: { display_name: displayName.trim() } } : {}) });
    if (response.access_token) {
      changeSession(storeSession(response)); setError('');
      return 'Angemeldet. Deine persönlichen Daten bleiben auf diesem Gerät.';
    }
    if (Array.isArray(response.identities) && response.identities.length === 0) return 'Falls dieses Konto bereits besteht, melde dich bitte an. Es wird kein zweites Konto erstellt.';
    sessionStorage.setItem(pendingEmailKey, email);
    window.location.assign('/konto/bestaetigen');
    return 'Bitte bestätige deine E-Mail.';
  }
  async function action(action: string, cid: string | null, payload: unknown = {}) {
    const s = await validSession();
    const result = await request('/rest/v1/rpc/planner_action', { action, cid, payload }, s.access_token);
    if (result.error) throw new Error(result.error);
    return result;
  }
  async function saveClass(c: SharedClass, next: PlannerData): Promise<boolean> {
    const generation = epoch.current;
    try {
      const plan = sharedFields(validateData(next));
      const result = await action('save', c.id, { revision: c.revision, plan });
      if (generation !== epoch.current) return false;
      setClasses(previous => previous.map(item => item.id === c.id ? { ...item, revision: result.revision, plan: validateData({ ...initialData(), ...result.plan, className: item.name }) } : item));
      setError(''); return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.'); return false; }
  }
  async function logout() {
    const token = currentSession.current?.access_token;
    try { if (token) await request('/auth/v1/logout', {}, token); }
    finally { sessionStorage.removeItem(sessionKey); changeSession(null); setError(''); }
  }
  return { session, authReady, classesReady, classes, error, authenticate, logout, action, refresh, saveClass };
}
export type ClassConnection = ReturnType<typeof useClasses>;
