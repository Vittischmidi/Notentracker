'use client';
import { useState, type FormEvent } from 'react';
import { Modal } from './ui';
import { dateKey, weekdays, type Appointment, type Lesson, type Occurrence, type PlannerData } from '../lib/planner';
export type EditorRequest = { kind: 'lesson' | 'exam' | 'event'; date: string; weekday: number; existing?: Occurrence; copy?: Occurrence };
export function Editor({ request, data, onSave, close, storageError }: {
  request: EditorRequest; data: PlannerData; onSave: (next: PlannerData) => boolean; close: () => void; storageError: string;
}) {
  const original = request.existing;
  const source = original || request.copy;
  const lesson = data.lessons.find(l => l.id === original?.id);
  const [kind, setKind] = useState(request.kind);
  const [categoryId, setCategory] = useState(source?.categoryId || data.categories[0].id);
  const [title, setTitle] = useState(source?.title || '');
  const [weekday, setWeekday] = useState(lesson?.weekday || Math.min(5, request.weekday));
  const [date, setDate] = useState(request.date || dateKey(new Date()));
  const [start, setStart] = useState(source?.start || '08:00');
  const [end, setEnd] = useState(source?.end || '08:45');
  const [teacher, setTeacher] = useState(source?.teacher || '');
  const [room, setRoom] = useState(source?.room || '');
  const [notes, setNotes] = useState(source?.notes || '');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (end <= start) { setError('Das Ende muss nach dem Beginn liegen.'); return; }
    if (!title.trim()) { setError('Bitte gib eine Bezeichnung ein.'); return; }
    const common = { id: original?.id || crypto.randomUUID(), categoryId, title: title.trim(), start, end, teacher: teacher.trim(), room: room.trim(), notes: notes.trim() };
    let next: PlannerData;
    if (kind === 'lesson') {
      const value: Lesson = { ...common, weekday };
      next = { ...data, lessons: [...data.lessons.filter(l => l.id !== value.id), value] };
      // Moving the weekly lesson invalidates cancellations on its former weekday.
      if (lesson && lesson.weekday !== weekday) next.cancellations = data.cancellations.filter(c => c.lessonId !== value.id);
    } else {
      const value: Appointment = { ...common, kind, date };
      next = { ...data, appointments: [...data.appointments.filter(a => a.id !== value.id), value] };
    }
    if (onSave(next)) close();
  }
  function remove() {
    if (!original) return;
    const next = kind === 'lesson'
      ? { ...data, lessons: data.lessons.filter(l => l.id !== original.id), cancellations: data.cancellations.filter(c => c.lessonId !== original.id) }
      : { ...data, appointments: data.appointments.filter(a => a.id !== original.id) };
    if (onSave(next)) close();
  }
  return <Modal title={original ? 'Eintrag bearbeiten' : kind === 'lesson' ? 'Neue Lektion' : 'Neuer Termin'} close={close}>
    <form onSubmit={submit} className="entry-form">
      {request.copy && <p className="hint">Die Angaben sind übernommen. Passe Tag und Zeit an, bevor du den neuen Eintrag speicherst.</p>}
      {kind !== 'lesson' && <div className="segmented"><button type="button" aria-pressed={kind === 'event'} onClick={() => setKind('event')}>Termin</button><button type="button" aria-pressed={kind === 'exam'} onClick={() => setKind('exam')}>Prüfung</button></div>}
      {kind === 'lesson' && <p className="hint">Diese Lektion wiederholt sich jede Woche. Änderungen gelten für den gesamten Wochenplan.</p>}
      <label>Bezeichnung<input autoFocus maxLength={100} required value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'lesson' ? 'z. B. Mathematik' : 'z. B. Prüfung Bruchrechnen'} /></label>
      <label>Fach oder Kategorie<select value={categoryId} onChange={e => setCategory(e.target.value)}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {kind === 'lesson' ? <label>Wochentag<select value={weekday} onChange={e => setWeekday(Number(e.target.value))}>{weekdays.slice(0, 5).map((name, i) => <option value={i + 1} key={name}>{name}</option>)}</select></label>
        : <label>Datum<input type="date" min="1900-01-01" max="2200-12-31" required value={date} onChange={e => setDate(e.target.value)} /></label>}
      <div className="form-pair"><label>Beginn<input type="time" required value={start} onChange={e => setStart(e.target.value)} /></label><label>Ende<input type="time" required value={end} onChange={e => setEnd(e.target.value)} /></label></div>
      <div className="form-pair"><label>Lehrperson<input maxLength={80} value={teacher} onChange={e => setTeacher(e.target.value)} placeholder="Optional" /></label><label>Zimmer oder Ort<input maxLength={80} value={room} onChange={e => setRoom(e.target.value)} placeholder="z. B. B204" /></label></div>
      <label>Notizen<textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Lernziele, Material oder weitere Informationen" /></label>
      {error && <p role="alert" className="error">{error}</p>}
      {storageError && <p role="alert" className="error">{storageError}</p>}
      {deleting && <div className="warning"><p>{kind === 'lesson' ? 'Diese Lektion aus dem gesamten Wochenplan löschen?' : 'Diesen Termin löschen?'}</p><button type="button" className="danger" onClick={remove}>Endgültig löschen</button><button type="button" onClick={() => setDeleting(false)}>Behalten</button></div>}
      <footer className="form-actions">{original && <button type="button" className="text-danger" onClick={() => setDeleting(true)}>Löschen</button>}<button type="button" onClick={close}>Abbrechen</button><button className="primary" type="submit">Speichern</button></footer>
    </form>
  </Modal>;
}
