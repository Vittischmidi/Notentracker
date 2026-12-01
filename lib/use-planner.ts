'use client';
import { useEffect, useRef, useState } from 'react';
import { initialData, STORAGE_KEY, validateData, type PlannerData } from './planner';
export function usePlanner() {
  const [data, setData] = useState<PlannerData>(initialData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const lastRaw = useRef<string | null>(null);
  const writable = useRef(true);
  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        setData(raw ? validateData(JSON.parse(raw)) : initialData());
        lastRaw.current = raw;
        writable.current = true;
      } catch {
        writable.current = false;
        setError('Die gespeicherten Daten konnten nicht gelesen werden. Bitte lade die Seite neu oder stelle eine Sicherung wieder her.');
      }
      setReady(true);
    };
    read();
    const changed = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key === null) read(); };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function save(next: PlannerData, restore = false): boolean {
    try {
      if (!writable.current && !restore) throw new Error('Speichern ist gesperrt, damit vorhandene Daten erhalten bleiben. Stelle zuerst eine Sicherung wieder her.');
      if (!restore && localStorage.getItem(STORAGE_KEY) !== lastRaw.current) {
        throw new Error('Der Plan wurde in einem anderen Fenster geändert. Bitte lade die Seite neu und versuche es erneut.');
      }
      const valid = validateData(next);
      const raw = JSON.stringify(valid);
      localStorage.setItem(STORAGE_KEY, raw);
      lastRaw.current = raw;
      writable.current = true;
      setData(valid); setError('');
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Speichern fehlgeschlagen.';
      setError(message.includes('quota') || message.includes('Quota')
        ? 'Der Gerätespeicher ist voll. Exportiere eine Sicherung. Deine Eingabe bleibt geöffnet.' : message);
      return false;
    }
  }
  return { data, ready, error, setError, save };
}
