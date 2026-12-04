'use client';
import { useState } from 'react';
import { correctSemester, semesterImpact, type Semester, addSemester, moveDate, dateKey, type PlannerData, type Occurrence } from '../lib/planner';
import { Modal } from './ui';

export function PlanningExceptions({ data, save, add, planLabel, selectedDate, error = '' }: { data: PlannerData; save: (data: PlannerData) => boolean | Promise<boolean>; add: () => void; planLabel:string; selectedDate:string; error?: string }) {
  const [form, setForm] = useState<'vacation' | 'holiday' | 'closure' | 'semester' | null>(null);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(dateKey(new Date()));
  const [end, setEnd] = useState(dateKey(new Date()));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [copyFrom, setCopyFrom] = useState('');
  const [editing, setEditing] = useState<Semester | null>(null);
  const impact = form === 'semester' && editing ? semesterImpact(data,editing,{...editing,start,end}) : null;
  const ordered = [...data.semesters].sort((a,b) => a.start.localeCompare(b.start));
  function startSemester() {
    setEditing(null);
    const lastEnd = ordered.reduce((latest,s) => s.end > latest ? s.end : latest,'');
    const first = lastEnd ? moveDate(lastEnd,1) : selectedDate;
    setStart(first); setEnd(first); setTitle(''); setCopyFrom(''); setMessage(''); setForm('semester');
  }
  return <details className="planning-exceptions card"><summary>Ausnahmen & Schuljahr</summary>
    <p className="hint">Ferien, Feiertage und ganze freie Tage pausieren den Unterricht. Einzelne Zimmerwechsel findest du direkt bei der Lektion.</p>
    <div className="button-row">{(['vacation', 'holiday', 'closure', 'semester'] as const).map((kind, i) => <button key={kind} onClick={() => { if (kind === 'semester') startSemester(); else { setEditing(null); setMessage(''); setTitle(''); setStart(selectedDate); setEnd(selectedDate); setForm(kind); } }}>{['Ferien', 'Feiertag', 'Ganzer Tag frei', data.semesters.length ? 'Folgesemester vorbereiten' : 'Semester'][i]}</button>)}<button onClick={add}>Ausflug / Sonderlektion</button></div>
    {ordered.map(s => <div className="period-row" key={s.id}><span><strong>{s.title}</strong><small>{s.start} bis {s.end} · {s.end < dateKey(new Date()) ? 'Archiv' : s.start > dateKey(new Date()) ? 'Geplant' : 'Aktiv'}</small></span><button aria-label={s.title + ' bearbeiten'} onClick={() => {
      setEditing(s); setTitle(s.title); setStart(s.start); setEnd(s.end); setMessage(''); setForm('semester');
    }}>Bearbeiten</button></div>)}
    {data.periods.map(p => <div className="period-row" key={p.id}><span><strong>{p.title}</strong><small>{p.start} bis {p.end}</small></span><button disabled={busy} onClick={async () => { setBusy(true); try { await save({ ...data, periods: data.periods.filter(x => x.id !== p.id) }); } finally { setBusy(false); } }}>Entfernen</button></div>)}
    {form && <Modal title={form === 'semester' ? (editing ? 'Semester bearbeiten' : 'Semester eintragen') : 'Unterrichtsfreie Zeit'} close={() => setForm(null)}><form className="entry-form" onSubmit={async e => {
      e.preventDefault(); if (busy || end < start) return;
      setBusy(true); setMessage('');
      try {
        const p = {id:crypto.randomUUID(), title:title.trim(), start,end};
        const next = form === 'semester' ? (editing ? correctSemester(data,editing,title,start,end) : addSemester(data,p,copyFrom)) : {...data,periods:[...data.periods,{...p,kind:form}]};
        if (await save(next)) setForm(null);
      } catch (e) { setMessage(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.'); }
      finally { setBusy(false); }
    }}>
      <label>Bezeichnung<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label>Von<input required type="date" value={start} onChange={e => { setStart(e.target.value); if (e.target.value > end) setEnd(e.target.value); }} /></label>
      <label>Bis einschliesslich<input required type="date" min={start} value={end} onChange={e => setEnd(e.target.value)} /></label>
      {form === 'semester' && <><p className="hint">Plan: {planLabel}. Neue Wochenlektionen übernehmen das Semester des ausgewählten Datums.</p>
        {impact && <section aria-label="Wirkung der Korrektur"><h3>Wirkung der Korrektur</h3>
          <p>{impact.lessons.length} Wochenlektionen im Zeitraum {start} bis {end}</p>
          {impact.lessons.map(l => <div key={l.id}>{l.title} · {['Mo','Di','Mi','Do','Fr'][l.weekday-1]} {l.start}–{l.end}</div>)}
          <p>{impact.exams.length} verknüpfte Prüfungen</p>
          {impact.exams.map(a => <div key={a.id}>{a.title} · {a.date}</div>)}
          {impact.protectedDates.length > 0 && <p role="alert">Ausserhalb der neuen Grenzen: {impact.protectedDates.join(', ')}. Bitte passe den Zeitraum an.</p>}
        </section>}
        {!editing && ordered.length > 0 && <label>Wochenlektionen übernehmen<select value={copyFrom} onChange={e => setCopyFrom(e.target.value)}><option value="">Mit leerem Semester beginnen</option>{ordered.map(s => <option key={s.id} disabled={s.end >= start} value={s.id}>{s.title}</option>)}</select><small>Kopiert nur Wochenlektionen des gewählten Semesters. Prüfungen und einzelne Änderungen bleiben im bisherigen Plan.</small></label>}</>}
      {message && <p role="alert" className="error">{message}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy || !!impact?.protectedDates.length}>Speichern</button>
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
