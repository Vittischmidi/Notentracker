'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from './ui';
import { semestersOn, moveDate, weekStart, occursOn, clock, minutes, palette, dateKey, parseDate, weekdays, lessonFields, updateLesson, type Appointment, type Lesson, type Occurrence, type PlannerData } from '../lib/planner';
export type ExamDraft = {
  id: string; plan: string; title: string; notes: string; date: string; start: string; end: string;
  teacher: string; room: string; lessonId: string; categoryId: string; categoryName: string; baseline?: string; duration?: number | null;
};
export type EditorRequest = { draft?: ExamDraft; kind: 'lesson' | 'exam' | 'event'; date: string; weekday: number; existing?: Occurrence; copy?: Occurrence; lessonId?: string; timetable?: boolean };
export function Editor({ request, data, onSave, close, storageError, allowNewCategory = true, planLabel, planOptions, planId, changePlan, keepDraft, remember, showExam }: {
  planLabel: string; planId: string; planOptions?: {id:string; name:string}[];
  remember: (draft:ExamDraft) => void;
  changePlan: (id:string,draft:ExamDraft) => void; keepDraft: (draft:ExamDraft) => void; showExam: (entry: Occurrence) => void;
  request: EditorRequest; data: PlannerData; onSave: (next: PlannerData) => boolean | Promise<boolean>; close: () => void; storageError: string; allowNewCategory?: boolean;
}) {
  const draft = request.draft;
  const samePlan = draft?.plan === planId;
  const [entryId] = useState(() => draft?.id || request.existing?.id || crypto.randomUUID());
  const saving = useRef(false);
  const original = request.existing;
  const source = original && request.kind === 'lesson' ? { ...original, ...data.lessons.find(l => l.id === original.id) } : original || request.copy;
  const lesson = data.lessons.find(l => l.id === source?.id);
  const [busy, setBusy] = useState(false);
  const specialEvent = request.timetable || data.appointments.find(a => a.id === original?.id)?.timetable;
  const [replaceDay, setReplaceDay] = useState(data.periods.some(p => p.id === 'event-day:' + original?.id));
  const matchingSemesters = semestersOn(data.semesters, request.date);
  const [semesterId, setSemesterId] = useState(original ? lesson?.semesterId || ''
    : matchingSemesters.length === 1 ? matchingSemesters[0].id : '');
  const semesterRequired = request.kind === 'lesson' && !original && data.semesters.length > 0;
  const preset = data.lessons.find(row => row.id === request.lessonId);
  const currentRecord = original?.kind === 'lesson' ? lesson : data.appointments.find(row => row.id === original?.id);
  const [initialRecord] = useState(() => draft?.baseline ?? JSON.stringify(currentRecord));
  function currentEntry() {
    if (!original || JSON.stringify(currentRecord) === initialRecord) return true;
    setError('Dieser Eintrag wurde in einem anderen Fenster geändert oder gelöscht. Deine Eingabe bleibt geöffnet.');
    return false;
  }
  const [unlinkNotice, setUnlinkNotice] = useState(draft?.lessonId && !samePlan ? 'Die Lektion gehört zum vorherigen Plan. Wähle hier eine passende Lektion.' : '');
  const kind = request.kind;
  const [categoryId, setCategory] = useState((samePlan && draft?.categoryId) || source?.categoryId || preset?.categoryId || data.categories[0].id);
  const [categoryName, setCategoryName] = useState(samePlan ? draft?.categoryName || '' : '');
  const [eventColor, setEventColor] = useState(data.categories.find(c => c.id === source?.categoryId)?.color || palette[0]);
  const [title, setTitle] = useState(draft?.title ?? (source?.kind === 'exam' && source.title === data.categories.find(c => c.id === source.categoryId)?.name + ' Prüfung' ? '' : source?.title || ''));
  const [weekday, setWeekday] = useState(lesson?.weekday || Math.min(5, request.weekday));
  const [date, setDate] = useState(draft?.date || request.date || dateKey(new Date()));
  const [lessonId, setLessonId] = useState((samePlan && draft?.lessonId) || request.lessonId || original?.lessonId || '');
  const availableLessons = data.lessons.filter(l => l.weekday === (parseDate(date).getDay() + 6) % 7 + 1 && (!l.semesterId || data.semesters.some(s => s.id === l.semesterId && s.start <= date && s.end >= date)))
    .map(l => ({ ...l, ...data.overrides.find(o => o.lessonId === l.id && o.date === date) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const linkedLesson = kind === 'exam' ? availableLessons.find(l => l.id === lessonId) : undefined;
  function chooseLesson(id: string) {
    const existing = occursOn(data,date).find(entry => entry.kind === 'exam' && entry.lessonId === id && entry.id !== original?.id);
    if (id && existing) { showExam(existing); return; }
    const selected = availableLessons.find(l => l.id === id);
    setLessonId(id); setUnlinkNotice('');
    if (selected) { setCategory(selected.categoryId); setTeacher(selected.teacher); setRoom(selected.room); }
    setError('');
  }
  const [start, setStart] = useState(draft?.start ?? (source?.start || preset?.start || '08:00'));
  const [end, setEnd] = useState(draft?.end ?? (source?.end || preset?.end || '08:45'));
  const [duration, setDuration] = useState<number | null>(draft ? draft.duration ?? null : source ? null : 45);
  const unit = data.preferences.lessonMinutes;
  const originalUnits = source ? (minutes(source.end) - minutes(source.start)) / unit : 1;
  const [count, setCount] = useState(Number.isInteger(originalUnits) && originalUnits >= 1 && originalUnits <= 8 ? String(originalUnits) : 'custom');
  const finish = kind === 'lesson' && count !== 'custom' ? clock(minutes(start) + Number(count) * unit) : end;
  const [teacher, setTeacher] = useState(draft?.teacher ?? (source?.teacher || ''));
  const [room, setRoom] = useState(draft?.room ?? (source?.room || ''));
  const [notes, setNotes] = useState(draft?.notes ?? (source?.notes || ''));
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  function snapshot(): ExamDraft {
    return { id:entryId, plan:planId, title, notes, date, start, end, room, teacher, lessonId, categoryId, categoryName, duration, baseline:initialRecord };
  }
  useEffect(() => {
    if (kind === 'exam') remember(snapshot());
  }, [kind, planId, entryId, title, notes, date, start, end, duration, room, teacher, lessonId, categoryId, categoryName]);
  function dismiss() {
    if (saving.current) return;
    if (kind === 'exam') keepDraft(snapshot());
    else close();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving.current || !currentEntry()) return;
    if (!linkedLesson && (finish <= start || minutes(finish) >= 1440)) { setError('Der Eintrag muss am selben Tag enden und das Ende nach dem Beginn liegen.'); return; }
    if (linkedLesson && data.appointments.some(a => a.id !== entryId && a.date === date && a.lessonId === linkedLesson.id)) { setError('Diese Lektion hat bereits eine Prüfung. Öffne sie zum Bearbeiten oder wähle eine andere Lektion.'); return; }
    const newName = categoryName.trim();
    if (kind !== 'event' && !linkedLesson && categoryId === 'other' && !newName) { setError('Bitte gib den Namen des neuen Fachs ein.'); return; }
    const duplicateCategory = data.categories.find(c => c.name.trim().toLocaleLowerCase() === newName.toLocaleLowerCase());
    if (kind !== 'event' && !linkedLesson && categoryId === 'other' && duplicateCategory && duplicateCategory.id !== entryId + '-subject') {
      setError('Dieses Fach ist bereits vorhanden. Wähle es in der Fachliste oder verwende einen anderen Namen.');
      return;
    }
    const eventCategory = data.categories.find(c => c.id.startsWith('event-color:') && c.color === eventColor) || { id: 'event-color:' + eventColor.slice(1), name: 'Termin', color: eventColor };
    const category = kind === 'event' ? eventCategory : linkedLesson ? data.categories.find(c => c.id === linkedLesson.categoryId)! : categoryId !== 'other' ? data.categories.find(c => c.id === categoryId)!
      : duplicateCategory || { id: entryId + '-subject', name: newName, color: palette[data.categories.length % palette.length] };
    const resolvedTitle = title.trim() || category.name + (kind === 'exam' ? ' Prüfung' : '');
    const categories = data.categories.some(c => c.id === category.id) ? data.categories : [...data.categories, category];
    const common = { id: entryId, categoryId: category.id, title: resolvedTitle, start, end: finish, teacher: teacher.trim(), room: room.trim(), notes: notes.trim() };
    let next: PlannerData;
    if (kind === 'lesson') {
      const semester = data.semesters.find(s => s.id === semesterId);
      if ((semesterRequired || semesterId) && !semester) { setError('Wähle das Semester für diese Wochenlektion.'); return; }
      if (semester && semesterId !== lesson?.semesterId && data.appointments.some(a => a.lessonId === entryId && (a.date < semester.start || a.date > semester.end))) {
        setError('Eine verknüpfte Prüfung liegt ausserhalb dieses Semesters. Behalte die Zuordnung oder lege eine separate Wochenlektion an.'); return;
      }
      const value: Lesson = { ...common, weekday, ...(semesterId ? { semesterId } : {}) };
      next = updateLesson(data, value.id, value);
    } else {
      const value: Appointment = { ...common, kind, date, timetable: request.timetable ?? data.appointments.find(a => a.id === original?.id)?.timetable ?? false, ...(linkedLesson ? { ...lessonFields(linkedLesson), lessonId: linkedLesson.id } : {}) };
      const prior = !original && data.appointments.find(a => a.id === entryId);
      if (prior) {
        if (Object.keys({...prior,...value}).every(k => prior[k as keyof Appointment] === value[k as keyof Appointment])) close();
        else setError('Dieser Entwurf wurde bereits mit anderen Angaben gespeichert. Prüfe den vorhandenen Eintrag.');
        return;
      }
      next = { ...data, appointments: [...data.appointments.filter(a => a.id !== value.id), value] };
      next.periods = [...data.periods.filter(p => p.id !== 'event-day:' + value.id), ...(specialEvent && kind === 'event' && replaceDay ? [{ id: 'event-day:' + value.id, title: resolvedTitle, start: date, end: date, kind: 'closure' as const }] : [])];
    }
    saving.current = true; setBusy(true);
    try {
      if (await onSave({ ...next, categories })) close();
      else setError('Speichern wurde nicht bestätigt. Dein Entwurf bleibt geöffnet. Prüfe die Angaben und versuche es erneut.');
    } catch { setError('Speichern wurde nicht bestätigt. Dein Entwurf bleibt geöffnet.'); }
    finally { saving.current = false; setBusy(false); }
  }
  async function remove() {
    if (!original || !currentEntry()) return;
    const next = kind === 'lesson'
      ? updateLesson(data, original.id)
      : { ...data, appointments: data.appointments.filter(a => a.id !== original.id), periods: data.periods.filter(p => p.id !== 'event-day:' + original.id) };
    setBusy(true); try { if (await onSave(next)) close(); } finally { setBusy(false); }
  }
  return <Modal title={original ? 'Eintrag bearbeiten' : kind === 'lesson' ? 'Neue Lektion' : kind === 'exam' ? 'Neue Prüfung' : 'Neuer Termin'} close={dismiss}>
    <form onSubmit={submit} className="entry-form">
      {specialEvent && kind === 'event' && <label className="toggle-row"><span>Regulären Unterricht an diesem Tag ausfallen lassen</span><input type="checkbox" checked={replaceDay} onChange={e => setReplaceDay(e.target.checked)} /></label>}
      {request.copy && <p className="hint">Die Angaben sind übernommen. Passe Tag und Zeit an, bevor du den neuen Eintrag speicherst.</p>}
      {kind === 'exam' && (planOptions?.length ? <label>Prüfung eintragen in<select value={planId} disabled={busy} onChange={e => changePlan(e.target.value,snapshot())}><option value="personal">Privat</option>{planOptions.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label> : <p className="hint">Plan: {planLabel}</p>)}
      {kind === 'lesson' && <p className="hint">Diese Lektion wiederholt sich jede Woche. Änderungen gelten für den gesamten Wochenplan.</p>}
      {kind !== 'lesson' && <label>Datum<input autoFocus type="date" min="1900-01-01" max="2200-12-31" required value={date} onChange={e => { if (linkedLesson) { setCategory(linkedLesson.categoryId); setTeacher(linkedLesson.teacher); setRoom(linkedLesson.room); } if (lessonId) setUnlinkNotice('Die Verknüpfung wurde wegen des neuen Datums gelöst. Wähle bei Bedarf eine neue Lektion.'); setDate(e.target.value); setLessonId(''); setError(''); }} /></label>}
      {unlinkNotice && <p role="status">{unlinkNotice}</p>}
      {kind === 'exam' && <label>Mit Lektion verknüpfen<select value={lessonId} onChange={e => chooseLesson(e.target.value)}><option value="">Ohne Lektion eintragen</option>{availableLessons.map(l => {
        const occupied = data.appointments.some(a => a.id !== entryId && a.date === date && a.lessonId === l.id);
        const cancelled = data.periods.some(p => p.start <= date && p.end >= date) || data.cancellations.some(c => c.lessonId === l.id && c.date === date);
        return <option key={l.id} value={l.id}>{l.start}–{l.end} · {l.title}{occupied ? ' · Prüfung vorhanden' : cancelled ? ' · ausgefallen' : ''}</option>;
      })}</select><small className="hint">{availableLessons.length ? 'Übernimmt die Angaben der Lektion und zeigt an diesem Datum nur die Prüfung.' : 'An diesem Tag gibt es keine Wochenlektion. Trage die Angaben selbst ein.'}</small></label>}
      {kind === 'event' ? null : linkedLesson ? <div className="linked-lesson-preview" style={{ borderColor: data.categories.find(c => c.id === linkedLesson.categoryId)?.color }}><strong>{data.categories.find(c => c.id === linkedLesson.categoryId)?.name}</strong>{linkedLesson.title !== data.categories.find(c => c.id === linkedLesson.categoryId)?.name && <small>{linkedLesson.title}</small>}<span>{linkedLesson.start}–{linkedLesson.end} · {linkedLesson.end && minutes(linkedLesson.end) - minutes(linkedLesson.start)} Minuten</span><small>{[linkedLesson.teacher, linkedLesson.room].filter(Boolean).join(' · ') || 'Ohne Lehrperson oder Zimmer'}</small>{data.cancellations.some(c => c.lessonId === linkedLesson.id && c.date === date) && <small>Diese Lektion ist ausgefallen. Die Prüfung wird ebenfalls als ausgefallen angezeigt.</small>}</div> : <>
      <label>Fach oder Kategorie<select autoFocus={kind === 'lesson'} value={categoryId} onChange={e => { setCategory(e.target.value); if (kind === 'lesson') setTitle(''); }}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}{allowNewCategory && <option value="other">Andere …</option>}</select></label>
      {categoryId === 'other' && <label>Neues Fach<input maxLength={60} required value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="z. B. Geschichte" /><small className="hint">Eine passende Farbe wird automatisch zugeteilt.</small></label>}
      </>}
      <label>{kind === 'event' ? 'Bezeichnung' : 'Thema (optional)'}<input required={kind === 'event'} maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'event' ? 'z. B. Zahnarzt oder Treffen' : 'Ohne Eingabe wird der Fachname verwendet'} /></label>
      {kind === 'lesson' && data.semesters.length > 0 && <>
        <label>Semester<select required={semesterRequired} value={semesterId} onChange={e => setSemesterId(e.target.value)}
          aria-describedby={semesterRequired && matchingSemesters.length !== 1 ? 'semester-choice-hint' : undefined}>
          <option value="">{semesterRequired ? 'Semester wählen' : 'Ohne zeitliche Begrenzung'}</option>
          {data.semesters.map(s => <option key={s.id} value={s.id}>{s.title} · {s.start} bis {s.end}</option>)}
        </select></label>
        {semesterRequired && matchingSemesters.length !== 1 && <small id="semester-choice-hint">{matchingSemesters.length
          ? 'Mehrere gespeicherte Semester umfassen dieses Datum. Wähle das passende Semester.'
          : semesterId ? 'Diese Wochenlektion wird im Semester «' + data.semesters.find(s => s.id === semesterId)?.title + '» gespeichert.' : 'Am gewählten Datum ist kein Semester aktiv. Wähle bewusst einen Zeitraum für die Wochenlektion.'}</small>}
      </>}
      {kind === 'lesson' && <label>Wochentag<select value={weekday} onChange={e => setWeekday(Number(e.target.value))}>{weekdays.slice(0, 5).map((name, i) => <option value={i + 1} key={name}>{name}</option>)}</select></label>}
      {!linkedLesson && <>
      <div className="form-pair"><TimeSelect label="Beginn" legacy={source?.start} value={start} onChange={value => { setStart(value); if (kind !== 'lesson' && value && duration !== null) setEnd(minutes(value) + duration < 1440 ? clock(minutes(value) + duration) : ''); }} />
        {kind === 'lesson' ? <label>Anzahl Lektionen<select value={count} onChange={e => setCount(e.target.value)}>{Array.from({ length: 8 }, (_, i) => <option key={i} value={i + 1}>{i + 1} · {(i + 1) * unit} Minuten</option>)}<option value="custom">Eigene Dauer</option></select></label> : <TimeSelect label="Ende" legacy={source?.end} value={end} onChange={v => { setDuration(null); setEnd(v); }} />}</div>
      {kind !== 'lesson' && <label>Dauer<select value={duration ?? ''} onChange={e => { const n = Number(e.target.value); setDuration(n || null); if (n) setEnd(clock(minutes(start)+n)); }}>
        <option value="">Eigene Zeit</option>{[15,30,45,60,90].map(n => <option key={n} value={n} disabled={minutes(start)+n>=1440}>{n} Minuten</option>)}</select></label>}
      {kind === 'lesson' && (count === 'custom' ? <TimeSelect label="Ende" legacy={source?.end} value={end} onChange={v => { setDuration(null); setEnd(v); }} /> : <p className="duration-preview">{start} bis <strong>{finish}</strong> · {Number(count) * unit} Minuten</p>)}
      {kind === 'lesson' && <div className="form-pair"><label>Lehrperson<input maxLength={80} value={teacher} onChange={e => setTeacher(e.target.value)} placeholder="Optional" /></label><label>Zimmer oder Ort<input maxLength={80} value={room} onChange={e => setRoom(e.target.value)} placeholder="z. B. B204" /></label></div>}
      </>}
      {kind === 'lesson' && original && data.appointments.some(a => a.lessonId === original.id) && <p className="hint">Verknüpfte Prüfungen übernehmen Änderungen an Zeit, Fach, Lehrperson und Zimmer. Beim Wechsel des Wochentags oder Löschen bleiben die Prüfungen als eigene Einträge am bisherigen Datum erhalten.</p>}
      {kind === 'event' ? <details><summary>Mehr</summary><label>Zimmer oder Ort<input maxLength={80} value={room} onChange={e => setRoom(e.target.value)} /></label><label>Farbe<input type="color" value={eventColor} onChange={e => setEventColor(e.target.value)} /></label><label>Notizen<textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Lernziele, Material oder weitere Informationen" /></label></details> : kind === 'exam' ? <details><summary>Mehr</summary>{!linkedLesson && <><label>Lehrperson<input maxLength={80} value={teacher} onChange={e => setTeacher(e.target.value)} /></label><label>Zimmer oder Ort<input maxLength={80} value={room} onChange={e => setRoom(e.target.value)} /></label></>}<label>Notizen<textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} rows={3} /></label></details> : <label>Notizen<textarea maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Lernziele, Material oder weitere Informationen" /></label>}
      {kind === 'lesson' && minutes(finish) - minutes(start) >= 720 && <p className="hint">Diese Lektion dauert mindestens zwölf Stunden. Bitte prüfe Beginn und Ende.</p>}
      {date && occursOn(data, kind === 'lesson' ? moveDate(weekStart(date), weekday - 1) : date).some(entry => !entry.cancelled && entry.id !== original?.id && entry.id !== linkedLesson?.id && entry.start < (linkedLesson?.end || finish) && entry.end > (linkedLesson?.start || start)) && <p className="hint">Eine andere Lektion oder ein Termin überschneidet sich mit dieser Zeit. Du kannst trotzdem speichern.</p>}
      {error && !storageError && <p role="alert" className="error">{error}</p>}
      {storageError && <p role="alert" className="error">{storageError}</p>}
      {deleting && <div className="warning"><p>{kind === 'lesson' ? 'Diese Lektion aus dem gesamten Wochenplan löschen?' : 'Diesen Termin löschen?'}</p><button type="button" className="danger" onClick={remove}>Endgültig löschen</button><button type="button" onClick={() => setDeleting(false)}>Behalten</button></div>}
      <footer className="form-actions">{original && <button type="button" className="text-danger" onClick={() => setDeleting(true)}>Löschen</button>}<button type="button" disabled={busy} onClick={close}>{kind === 'exam' ? 'Entwurf verwerfen' : 'Abbrechen'}</button><button className="primary" type="submit" disabled={busy}>{kind === 'exam' ? 'Prüfung speichern' : 'Speichern'}</button></footer>
    </form>
  </Modal>;
}
function TimeSelect({ label, value, legacy, onChange }: { legacy?: string; label: string; value: string; onChange: (value: string) => void }) {
  return <label>{label}<input type="time" min="00:00" max="23:59" required step={legacy === value && minutes(value) % 5 !== 0 ? 60 : 300} value={value} onChange={e => onChange(e.target.value)} /></label>;
}
