'use client';
import { useState } from 'react';
import { dateKey, type PlannerData, type Occurrence } from '../lib/planner';
import { Modal } from './ui';

export function PlanningExceptions({ data, save, add, error = '' }: { data: PlannerData; save: (data: PlannerData) => boolean | Promise<boolean>; add: () => void; error?: string }) {
  const [form, setForm] = useState<'vacation' | 'holiday' | 'closure' | 'semester' | null>(null);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(dateKey(new Date()));
  const [end, setEnd] = useState(dateKey(new Date()));
  const [busy, setBusy] = useState(false);
  return <details className="planning-exceptions card"><summary>Ausnahmen & Schuljahr</summary>
    <p className="hint">Ferien, Feiertage und ganze freie Tage pausieren den Unterricht. Einzelne Zimmerwechsel findest du direkt bei der Lektion.</p>
    <div className="button-row">{(['vacation', 'holiday', 'closure', 'semester'] as const).map((kind, i) => <button key={kind} onClick={() => { setTitle(''); setForm(kind); }}>{['Ferien', 'Feiertag', 'Ganzer Tag frei', 'Semester'][i]}</button>)}<button onClick={add}>Ausflug / Sonderlektion</button></div>
    {[...data.periods, ...data.semesters].map(p => <div className="period-row" key={p.id}><span><strong>{p.title}</strong><small>{p.start} bis {p.end}{'kind' in p ? '' : ' · Semester'}</small></span><button disabled={busy} onClick={async () => { setBusy(true); try { await save({ ...data, periods: data.periods.filter(x => x.id !== p.id), semesters: data.semesters.filter(x => x.id !== p.id), lessons: data.lessons.map(l => l.semesterId === p.id ? { ...l, semesterId: undefined } : l) }); } finally { setBusy(false); } }}>Entfernen</button></div>)}
    {form && <Modal title={form === 'semester' ? 'Semester eintragen' : 'Unterrichtsfreie Zeit'} close={() => setForm(null)}><form className="entry-form" onSubmit={async e => { e.preventDefault(); if (end < start) return; setBusy(true); try { const p = { id: crypto.randomUUID(), title: title.trim(), start, end }; if (await save(form === 'semester' ? { ...data, semesters: [...data.semesters, p] } : { ...data, periods: [...data.periods, { ...p, kind: form }] })) setForm(null); } finally { setBusy(false); } }}>
      <label>Bezeichnung<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label>Von<input required type="date" value={start} onChange={e => { setStart(e.target.value); if (e.target.value > end) setEnd(e.target.value); }} /></label>
      <label>Bis einschliesslich<input required type="date" min={start} value={end} onChange={e => setEnd(e.target.value)} /></label>
      {form === 'semester' && <p className="hint">Ordne Wochenlektionen diesem Semester im Lektionsformular zu. Bestehende Lektionen bleiben unverändert.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy}>Speichern</button>
    </form></Modal>}
  </details>;
}

export function OccurrenceEditor({ entry, data, save, close, error }: { entry: Occurrence; data: PlannerData; save: (data: PlannerData) => boolean | Promise<boolean>; close: () => void; error: string }) {
  const lessonId = entry.lessonId || entry.id;
  const lesson = data.lessons.find(l => l.id === lessonId)!;
  const existing = data.overrides.find(o => o.lessonId === lessonId && o.date === entry.date);
  const [draft, setDraft] = useState(existing || { lessonId, date: entry.date, title: lesson.title, room: entry.room, teacher: entry.teacher, start: entry.start, end: entry.end, notes: lesson.notes });
  const [busy, setBusy] = useState(false);
  async function persist(remove = false) {
    setBusy(true);
    try { if (await save({ ...data, overrides: [...data.overrides.filter(o => o.lessonId !== lessonId || o.date !== entry.date), ...(remove ? [] : [draft])] })) close(); } finally { setBusy(false); }
  }
  return <Modal title="Nur diesen Tag ändern" close={close}><form className="entry-form" onSubmit={e => { e.preventDefault(); if (draft.end > draft.start) void persist(); }}><p className="hint">Gilt nur am {entry.date}. Der Wochenplan bleibt erhalten.</p>
    {(['title', 'room', 'teacher', 'start', 'end', 'notes'] as const).map((key, i) => <label key={key}>{['Bezeichnung', 'Zimmer oder Ort', 'Lehrperson', 'Beginn', 'Ende', 'Notizen'][i]}<input required={['title', 'start', 'end'].includes(key)} type={key === 'start' || key === 'end' ? 'time' : 'text'} maxLength={key === 'notes' ? 2000 : key === 'title' ? 100 : 80} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>)}
    {draft.end <= draft.start && <p className="error">Das Ende muss nach dem Beginn liegen.</p>}{error && <p className="error" role="alert">{error}</p>}
    <div className="button-row">{existing && <button type="button" disabled={busy} onClick={() => void persist(true)}>Änderung zurücknehmen</button>}<button className="primary" disabled={busy}>Speichern</button></div>
  </form></Modal>;
}
