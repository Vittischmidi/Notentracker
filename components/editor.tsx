'use client';
import { useState, type FormEvent } from 'react';
import { Modal } from './ui';
import { clock, minutes, palette, dateKey, weekdays, type Appointment, type Lesson, type Occurrence, type PlannerData } from '../lib/planner';
export type EditorRequest = { kind: 'lesson' | 'exam' | 'event'; date: string; weekday: number; existing?: Occurrence; copy?: Occurrence };
export function Editor({ request, data, onSave, close, storageError }: {
  request: EditorRequest; data: PlannerData; onSave: (next: PlannerData) => boolean; close: () => void; storageError: string;
}) {
  const original = request.existing;
  const source = original || request.copy;
  const lesson = data.lessons.find(l => l.id === original?.id);
  const [kind, setKind] = useState(request.kind);
  const [categoryId, setCategory] = useState(source?.categoryId || data.categories[0].id);
  const [categoryName, setCategoryName] = useState('');
  const [title, setTitle] = useState(source?.title || '');
  const [weekday, setWeekday] = useState(lesson?.weekday || Math.min(5, request.weekday));
  const [date, setDate] = useState(request.date || dateKey(new Date()));
  const [start, setStart] = useState(source?.start || '08:00');
  const [end, setEnd] = useState(source?.end || '08:45');
  const unit = data.preferences.lessonMinutes;
  const originalUnits = source ? (minutes(source.end) - minutes(source.start)) / unit : 1;
  const [count, setCount] = useState(Number.isInteger(originalUnits) && originalUnits >= 1 && originalUnits <= 8 ? String(originalUnits) : 'custom');
  const finish = kind === 'lesson' && count !== 'custom' ? clock(minutes(start) + Number(count) * unit) : end;
  const [teacher, setTeacher] = useState(source?.teacher || '');
  const [room, setRoom] = useState(source?.room || '');
  const [notes, setNotes] = useState(source?.notes || '');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (finish <= start || minutes(finish) >= 1440) { setError('Die Lektion muss am selben Tag enden und das Ende nach dem Beginn liegen.'); return; }
    const newName = categoryName.trim();
    if (categoryId === 'other' && !newName) { setError('Bitte gib den Namen des neuen Fachs ein.'); return; }
    const duplicateCategory = data.categories.find(c => c.name.toLocaleLowerCase() === newName.toLocaleLowerCase());
    const category = categoryId !== 'other' ? data.categories.find(c => c.id === categoryId)!
      : duplicateCategory || { id: crypto.randomUUID(), name: newName, color: palette[data.categories.length % palette.length] };
    const resolvedTitle = title.trim() || category.name + (kind === 'exam' ? ' Prüfung' : '');
    const categories = data.categories.some(c => c.id === category.id) ? data.categories : [...data.categories, category];
    const common = { id: original?.id || crypto.randomUUID(), categoryId: category.id, title: resolvedTitle, start, end: finish, teacher: teacher.trim(), room: room.trim(), notes: notes.trim() };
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
    if (onSave({ ...next, categories })) close();
  }
  function remove() {
    if (!original) return;
    const next = kind === 'lesson'
      ? { ...data, lessons: data.lessons.filter(l => l.id !== original.id), cancellations: data.cancellations.filter(c => c.lessonId !== original.id) }
      : { ...data, appointments: data.appointments.filter(a => a.id !== original.id) };
    if (onSave(next)) close();
  }
  return <Modal title={original ? 'Eintrag bearbeiten' : kind === 'lesson' ? 'Neue Lektion' : kind === 'exam' ? 'Neue Prüfung' : 'Neuer Termin'} close={close}>
    <form onSubmit={submit} className="entry-form">
      {request.copy && <p className="hint">Die Angaben sind übernommen. Passe Tag und Zeit an, bevor du den neuen Eintrag speicherst.</p>}
      {source?.kind === 'event' && <div className="segmented"><button type="button" aria-pressed={kind === 'event'} onClick={() => setKind('event')}>Termin</button><button type="button" aria-pressed={kind === 'exam'} onClick={() => setKind('exam')}>Prüfung</button></div>}
      {kind === 'lesson' && <p className="hint">Diese Lektion wiederholt sich jede Woche. Änderungen gelten für den gesamten Wochenplan.</p>}
      <label>Fach oder Kategorie<select autoFocus value={categoryId} onChange={e => { setCategory(e.target.value); if (kind === 'lesson') setTitle(''); }}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="other">Andere …</option></select></label>
      {categoryId === 'other' && <label>Neues Fach<input maxLength={60} required value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="z. B. Geschichte" /><small className="hint">Eine passende Farbe wird automatisch zugeteilt.</small></label>}
      <label>{kind === 'lesson' ? 'Thema (optional)' : 'Bezeichnung (optional)'}<input maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ohne Eingabe wird der Fachname verwendet" /></label>
      {kind === 'lesson' ? <label>Wochentag<select value={weekday} onChange={e => setWeekday(Number(e.target.value))}>{weekdays.slice(0, 5).map((name, i) => <option value={i + 1} key={name}>{name}</option>)}</select></label>
        : <label>Datum<input type="date" min="1900-01-01" max="2200-12-31" required value={date} onChange={e => setDate(e.target.value)} /></label>}
      <div className="form-pair"><TimeSelect label="Beginn" value={start} onChange={value => { setStart(value); if (kind !== 'lesson' && minutes(value) + 45 < 1440) setEnd(clock(minutes(value) + 45)); }} />
        {kind === 'lesson' ? <label>Anzahl Lektionen<select value={count} onChange={e => setCount(e.target.value)}>{Array.from({ length: 8 }, (_, i) => <option key={i} value={i + 1}>{i + 1} · {(i + 1) * unit} Minuten</option>)}<option value="custom">Eigene Dauer</option></select></label> : <TimeSelect label="Ende" value={end} onChange={setEnd} />}</div>
      {kind === 'lesson' && (count === 'custom' ? <TimeSelect label="Ende" value={end} onChange={setEnd} /> : <p className="duration-preview">{start} bis <strong>{finish}</strong> · {Number(count) * unit} Minuten</p>)}
      <div className="form-pair"><label>Lehrperson<input maxLength={80} value={teacher} onChange={e => setTeacher(e.target.value)} placeholder="Optional" /></label><label>Zimmer oder Ort<input maxLength={80} value={room} onChange={e => setRoom(e.target.value)} placeholder="z. B. B204" /></label></div>
      <label>Notizen<textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Lernziele, Material oder weitere Informationen" /></label>
      {error && <p role="alert" className="error">{error}</p>}
      {storageError && <p role="alert" className="error">{storageError}</p>}
      {deleting && <div className="warning"><p>{kind === 'lesson' ? 'Diese Lektion aus dem gesamten Wochenplan löschen?' : 'Diesen Termin löschen?'}</p><button type="button" className="danger" onClick={remove}>Endgültig löschen</button><button type="button" onClick={() => setDeleting(false)}>Behalten</button></div>}
      <footer className="form-actions">{original && <button type="button" className="text-danger" onClick={() => setDeleting(true)}>Löschen</button>}<button type="button" onClick={close}>Abbrechen</button><button className="primary" type="submit">Speichern</button></footer>
    </form>
  </Modal>;
}
function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label>{label}<select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
    {minutes(value) % 5 !== 0 && <option value={value}>{value} (bestehend)</option>}
    {Array.from({ length: 288 }, (_, i) => clock(i * 5)).map(time => <option key={time} value={time}>{time}</option>)}
  </select></label>;
}
