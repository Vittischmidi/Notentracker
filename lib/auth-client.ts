'use client';
export const sessionKey = 'notentracker.auth.session';
export const pendingEmailKey = 'notentracker.auth.pending-email';
export type Session = { access_token: string; refresh_token?: string; expires_at: number; user: { id: string; email: string; user_metadata?: { display_name?: string } } };
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
export async function apiRequest(path: string, body?: unknown, token?: string, method?: string) {
  if (!url || !apiKey) throw new Error('Für diese Vorschau ist kein Kontodienst eingerichtet.');
  const response = await fetch(url + path, { method: method || (body ? 'POST' : 'GET'), headers: { apikey: apiKey, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages: Record<string, string> = {
      invalid_credentials: 'E-Mail oder Passwort stimmt nicht.', email_not_confirmed: 'Bitte bestätige zuerst deine E-Mail. Unter «E-Mail bestätigen» kannst du die Nachricht erneut anfordern.',
      user_already_exists: 'Dieses Konto besteht bereits. Bitte melde dich an.', email_exists: 'Diese E-Mail gehört bereits zu einem Konto.',
      weak_password: 'Das Passwort ist zu kurz oder zu leicht zu erraten. Verwende mindestens 6 Zeichen.',
      over_email_send_rate_limit: 'Bitte warte etwas, bevor du eine weitere E-Mail anforderst.', over_request_rate_limit: 'Zu viele Versuche. Bitte versuche es später nochmals.',
      email_address_not_authorized: 'Der Mailversand ist für diese Adresse noch nicht freigeschaltet.',
    };
    throw new Error(messages[result.code || result.error_code] || (response.status === 401 ? 'Bitte erneut anmelden. Deine Eingabe bleibt erhalten.' : result.message || result.msg || result.error_description || 'Die Verbindung ist fehlgeschlagen.'));
  }
  return result;
}
export function storeSession(response: { access_token: string; refresh_token?: string; expires_in?: number; expires_at?: number; user: Session['user'] }): Session {
  if (!response.access_token || !response.user?.id) throw new Error('Die Anmeldung konnte nicht bestätigt werden.');
  const session = { access_token: response.access_token, refresh_token: response.refresh_token, expires_at: response.expires_at || Date.now() / 1000 + (response.expires_in || 3600), user: response.user };
  sessionStorage.setItem(sessionKey, JSON.stringify(session));
  sessionStorage.removeItem(pendingEmailKey);
  return session;
}
export function confirmationUrl() { return window.location.origin + '/konto/bestaetigen'; }
export async function resendConfirmation(email: string) {
  await apiRequest('/auth/v1/resend?redirect_to=' + encodeURIComponent(confirmationUrl()), { type: 'signup', email: email.trim().toLowerCase() });
}
