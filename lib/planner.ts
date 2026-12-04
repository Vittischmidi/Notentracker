export type Category = { id: string; name: string; color: string };
export type Period = { id: string; title: string; start: string; end: string; kind: 'holiday' | 'vacation' | 'closure' };
export type Semester = { id: string; title: string; start: string; end: string };
export type LessonOverride = { lessonId: string; date: string; title: string; room: string; teacher: string; start: string; end: string; notes: string };
export type Grade = { id: string; categoryId: string; title: string; date: string; value: number; weight: number; notes: string };
export type Preferences = { showGrades: boolean; showStats: boolean; showCancelled: boolean; reduceMotion: boolean; timetableView: 'day' | 'week'; calendarView: 'day' | 'week' | 'month'; gradeDecimals: number; targetGrade: number; lessonMinutes: number };
export const defaultPreferences: Preferences = { showGrades: true, showStats: true, showCancelled: true, reduceMotion: false, timetableView: 'day', calendarView: 'month', gradeDecimals: 2, targetGrade: 4, lessonMinutes: 45 };
export type Lesson = {
  semesterId?: string;
  id: string; categoryId: string; title: string; weekday: number;
  start: string; end: string; teacher: string; room: string; notes: string;
};
export type Appointment = {
  timetable?: boolean;
  id: string; categoryId: string; title: string; date: string;
  start: string; end: string; teacher: string; room: string; notes: string;
  kind: 'exam' | 'event'; lessonId?: string;
};
export type PlannerData = {
  version: 1;
  categories: Category[];
  lessons: Lesson[];
  appointments: Appointment[];
  cancellations: { lessonId: string; date: string }[];
  className: string;
  grades: Grade[];
  preferences: Preferences;
  periods: Period[];
  semesters: Semester[];
  overrides: LessonOverride[];
  showPersonalEventsInTimetable: boolean;
  importClassExams: boolean;
};
export type Occurrence = {
  key: string; id: string; title: string; date: string; categoryId: string;
  start: string; end: string; teacher: string; room: string; notes: string;
  kind: 'lesson' | 'event' | 'exam'; cancelled: boolean; lessonId?: string;
};
export const STORAGE_KEY = 'notentracker.planner.v1';
export const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const palette = ['#32725c', '#496db0', '#9064a6', '#ad6538', '#a24766', '#427a86', '#7c793a', '#686b80'];
export function initialData(): PlannerData {
  return {
    version: 1,
    categories: ['Mathematik', 'Deutsch', 'Englisch', 'Natur und Technik', 'Sport'].map((name, i) => ({
      id: 'subject-' + i, name, color: palette[i],
    })),
    lessons: [], appointments: [], cancellations: [], className: '', grades: [], preferences: { ...defaultPreferences },
    periods: [], semesters: [], overrides: [], showPersonalEventsInTimetable: false, importClassExams: true,
  };
}
export function dateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function parseDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}
export function moveDate(key: string, amount: number): string {
  const date = parseDate(key);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}
export function weekStart(key: string): string {
  const weekday = (parseDate(key).getDay() + 6) % 7;
  return moveDate(key, -weekday);
}
export function monthDays(key: string): string[] {
  const date = parseDate(key);
  date.setDate(1);
  const first = weekStart(dateKey(date));
  return Array.from({ length: 42 }, (_, i) => moveDate(first, i));
}
export function moveMonth(key: string, amount: number): string {
  const date = parseDate(key);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + amount);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, last));
  return dateKey(date);
}
export function minutes(time: string): number {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}
export function clock(total: number): string {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}
export function semestersOn(semesters: Semester[], date: string): Semester[] {
  return semesters.filter(s => s.start <= date && date <= s.end);
}

function checkSemesterRange(others: Semester[], semester: Semester) {
  if (!semester.title.trim() || !validDate(semester.start) || !validDate(semester.end) || semester.start > semester.end)
    throw new Error('Bitte gib eine Bezeichnung und einen gültigen Zeitraum ein.');
  const overlap = others.find(s => s.start <= semester.end && semester.start <= s.end);
  if (overlap) throw new Error('Dieser Zeitraum überschneidet sich mit «' + overlap.title + '».');
}

export function semesterImpact(data: PlannerData, previous: Semester, next: Semester) {
  const lessons = data.lessons.filter(l => l.semesterId === previous.id);
  const ids = new Set(lessons.map(l => l.id));
  const exams = data.appointments.filter(a => a.kind === 'exam' && a.lessonId && ids.has(a.lessonId));
  const excluded = (date: string) => previous.start <= date && date <= previous.end && (date < next.start || date > next.end);
  const protectedDates = [...new Set([
    ...exams.filter(a => excluded(a.date)).map(a => 'Prüfung «' + a.title + '» am ' + a.date),
    ...data.overrides.filter(o => ids.has(o.lessonId) && excluded(o.date)).map(o => 'Einzeländerung am ' + o.date),
    ...data.cancellations.filter(c => ids.has(c.lessonId) && excluded(c.date)).map(c => 'Ausfall am ' + c.date),
  ])];
  return {lessons, exams, protectedDates};
}

export function correctSemester(data: PlannerData, previous: Semester, title: string, start: string, end: string): PlannerData {
  const current = data.semesters.find(s => s.id === previous.id);
  if (!current || current.title !== previous.title || current.start !== previous.start || current.end !== previous.end)
    throw new Error('Dieses Semester wurde inzwischen geändert. Öffne die Korrektur erneut.');
  const next = {...current, title:title.trim(), start, end};
  checkSemesterRange(data.semesters.filter(s => s.id !== current.id), next);
  if (semesterImpact(data,current,next).protectedDates.length) throw new Error('Wähle Grenzen, die alle bisher enthaltenen datierten Einträge einschliessen.');
  return {...data, semesters:data.semesters.map(s => s.id === current.id ? next : s)};
}

export function addSemester(data: PlannerData, semester: Semester, copyFrom = ''): PlannerData {
  checkSemesterRange(data.semesters,semester);
  if (copyFrom && !data.semesters.some(s => s.id === copyFrom && s.end < semester.start))
    throw new Error('Zum Kopieren muss das Quellsemester vor dem neuen Semester enden.');
  const copies = copyFrom ? data.lessons.filter(l => l.semesterId === copyFrom)
    .map(l => ({...l, id:crypto.randomUUID(), semesterId:semester.id})) : [];
  return {...data, semesters:[...data.semesters,semester], lessons:[...data.lessons,...copies]};
}

export function occursOn(data: PlannerData, date: string): Occurrence[] {
  const day = (parseDate(date).getDay() + 6) % 7 + 1;
  const appointments = data.appointments.filter(a => a.date === date);
  const replaced = new Set(appointments.filter(a => a.kind === 'exam' && a.lessonId).map(a => a.lessonId));
  const closed = data.periods?.some(p => p.start <= date && p.end >= date);
  const active = (l: Lesson) => !l.semesterId || data.semesters?.some(s => s.id === l.semesterId && s.start <= date && s.end >= date);
  const override = (id: string) => data.overrides?.find(o => o.lessonId === id && o.date === date);
  const lessons: Occurrence[] = data.lessons.filter(l => l.weekday === day && active(l) && !replaced.has(l.id)).map(l => ({
    ...l, date, key: l.id + ':' + date, kind: 'lesson',
    ...override(l.id),
    cancelled: !!closed || data.cancellations.some(c => c.lessonId === l.id && c.date === date),
  }));
  const events: Occurrence[] = appointments.map(a => {
    const linked = data.lessons.find(l => l.id === a.lessonId && l.weekday === day);
    const change = linked && override(linked.id);
    return { ...a, ...(linked ? lessonFields(linked) : {}), ...(change ? { start: change.start, end: change.end, room: change.room, teacher: change.teacher } : {}), key: a.id,
      cancelled: (a.kind === 'exam' && !!closed) || (!!linked && (!active(linked) || data.cancellations.some(c => c.lessonId === linked.id && c.date === date))) };
  });
  return [...lessons, ...events].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}
export function lessonFields(lesson: Lesson) {
  return { categoryId: lesson.categoryId, start: lesson.start, end: lesson.end, teacher: lesson.teacher, room: lesson.room };
}
// Keep linked exams in sync. If a weekly lesson moves to another weekday or is
// deleted, preserve each exam at its original date/time as a standalone entry.
export function updateLesson(data: PlannerData, id: string, replacement?: Lesson): PlannerData {
  const original = data.lessons.find(l => l.id === id);
  return { ...data,
    lessons: replacement ? [...data.lessons.filter(l => l.id !== id), replacement] : data.lessons.filter(l => l.id !== id),
    appointments: data.appointments.map(a => {
      if (a.lessonId !== id) return a;
      if (replacement && replacement.weekday === (parseDate(a.date).getDay() + 6) % 7 + 1) return { ...a, ...lessonFields(replacement) };
      const { lessonId: _link, ...standalone } = a;
      return { ...standalone, ...(original ? lessonFields(original) : {}) };
    }),
    cancellations: replacement && original?.weekday === replacement.weekday ? data.cancellations : data.cancellations.filter(c => c.lessonId !== id),
    overrides: replacement && original?.weekday === replacement.weekday ? data.overrides : (data.overrides || []).filter(o => o.lessonId !== id),
  };
}
export function remainingToday(data: PlannerData, now: Date): Occurrence[] {
  const time = clock(now.getHours() * 60 + now.getMinutes());
  return occursOn(data, dateKey(now)).filter(e => !e.cancelled && e.end > time);
}
export function layoutEvents(events: Occurrence[]): { event: Occurrence; column: number; columns: number }[] {
  // Simultaneous entries share the available width, including chains of overlaps.
  const sorted = [...events].sort((a, b) => minutes(a.start) - minutes(b.start) || minutes(b.end) - minutes(a.end));
  const result: { event: Occurrence; column: number; columns: number }[] = [];
  let group: typeof result = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    group.forEach(item => { item.columns = ends.length; });
    result.push(...group);
    group = []; ends = [];
  };
  for (const event of sorted) {
    const start = minutes(event.start);
    const end = minutes(event.end);
    if (start >= groupEnd && group.length) flush();
    let column = ends.findIndex(value => value <= start);
    if (column === -1) column = ends.length;
    ends[column] = end;
    groupEnd = Math.max(group.length ? groupEnd : -1, end);
    group.push({ event, column, columns: 1 });
  }
  flush();
  return result;
}
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value >= '1900-01-01' && value <= '2200-12-31' && dateKey(parseDate(value)) === value;
}
function validText(value: unknown, limit: number, required = false): value is string {
  return typeof value === 'string' && value.length <= limit && (!required || value.trim().length > 0);
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
export function validateData(value: unknown): PlannerData {
  const fail = () => { throw new Error('Die Datei enthält ungültige Planerdaten. Deine bisherigen Daten bleiben erhalten.'); };
  if (!record(value) || value.version !== 1) return fail();
  if (!Array.isArray(value.categories) || !Array.isArray(value.lessons)
    || !Array.isArray(value.appointments) || !Array.isArray(value.cancellations)) return fail();
  if (value.categories.length < 1 || value.categories.length > 100
    || value.lessons.length > 500 || value.appointments.length > 5000 || value.cancellations.length > 10000) return fail();
  const categoryIds = new Set<string>();
  for (const category of value.categories) {
    if (!record(category) || !validText(category.id, 80, true) || categoryIds.has(category.id)
      || !validText(category.name, 60, true) || typeof category.color !== 'string'
      || !/^#[0-9a-f]{6}$/i.test(category.color)) return fail();
    categoryIds.add(category.id);
  }
  const ids = new Set<string>();
  for (const entry of [...value.lessons, ...value.appointments]) {
    if (!record(entry) || !validText(entry.id, 80, true) || ids.has(entry.id)
      || !validText(entry.title, 100, true) || !validText(entry.categoryId, 80, true)
      || !categoryIds.has(entry.categoryId) || !validTime(entry.start) || !validTime(entry.end)
      || entry.end <= entry.start || !validText(entry.room, 80) || !validText(entry.teacher, 80)
      || !validText(entry.notes, 2000)) return fail();
    ids.add(entry.id);
  }
  for (const lesson of value.lessons) {
    if (!record(lesson) || !Number.isInteger(lesson.weekday) || Number(lesson.weekday) < 1 || Number(lesson.weekday) > 5) return fail();
  }
  const linkedSlots = new Set<string>();
  for (const entry of value.appointments) {
    if (!record(entry) || !validDate(entry.date) || !['exam', 'event'].includes(String(entry.kind))) return fail();
    if (entry.lessonId !== undefined) {
      const linked = value.lessons.find(l => l.id === entry.lessonId);
      const slot = entry.lessonId + ':' + entry.date;
      if (entry.kind !== 'exam' || !validText(entry.lessonId, 80, true) || !linked
        || linked.weekday !== (parseDate(entry.date).getDay() + 6) % 7 + 1 || linkedSlots.has(slot)) return fail();
      linkedSlots.add(slot);
    }
  }
  const lessonIds = new Set(value.lessons.map(l => l.id));
  const cancelled = new Set<string>();
  for (const item of value.cancellations) {
    if (!record(item) || typeof item.lessonId !== 'string' || !lessonIds.has(item.lessonId) || !validDate(item.date)) return fail();
    const key = item.lessonId + ':' + item.date;
    if (cancelled.has(key)) return fail();
    cancelled.add(key);
  }
  if (!validText(value.className, 60)) return fail();
  // Additive migration keeps all existing v1 plans and backups readable.
  const grades = value.grades === undefined ? [] : value.grades;
  if (!Array.isArray(grades) || grades.length > 10000) return fail();
  for (const grade of grades) {
    if (!record(grade) || !validText(grade.id, 80, true) || ids.has(grade.id)
      || !validText(grade.categoryId, 80, true) || !categoryIds.has(grade.categoryId)
      || !validText(grade.title, 100, true) || !validDate(grade.date) || !validText(grade.notes, 2000)
      || typeof grade.value !== 'number' || !Number.isFinite(grade.value) || grade.value < 1 || grade.value > 6
      || typeof grade.weight !== 'number' || !Number.isFinite(grade.weight) || grade.weight <= 0 || grade.weight > 100) return fail();
    ids.add(grade.id);
  }
  if (value.preferences !== undefined && !record(value.preferences)) return fail();
  const preferences = { ...defaultPreferences, ...(value.preferences as Partial<Preferences> | undefined) };
  if (['showGrades', 'showStats', 'showCancelled', 'reduceMotion'].some(k => typeof preferences[k as keyof Preferences] !== 'boolean')
    || !['day', 'week'].includes(preferences.timetableView) || !['day', 'week', 'month'].includes(preferences.calendarView)
    || !Number.isInteger(preferences.gradeDecimals) || preferences.gradeDecimals < 0 || preferences.gradeDecimals > 4
    || !Number.isFinite(preferences.targetGrade) || preferences.targetGrade < 1 || preferences.targetGrade > 6
    || !Number.isInteger(preferences.lessonMinutes) || preferences.lessonMinutes < 15 || preferences.lessonMinutes > 90 || preferences.lessonMinutes % 5 !== 0) return fail();
  const periods = value.periods ?? [], semesters = value.semesters ?? [], overrides = value.overrides ?? [];
  for (const list of [periods, semesters]) {
    if (!Array.isArray(list) || list.length > 1000) return fail();
    const seen = new Set();
    for (const p of list) {
      if (!record(p) || !validText(p.id, 80, true) || seen.has(p.id) || !validText(p.title, 100, true)
        || !validDate(p.start) || !validDate(p.end) || p.end < p.start) return fail();
      seen.add(p.id);
    }
  }
  if ((periods as Period[]).some(p => !['holiday', 'vacation', 'closure'].includes(p.kind))) return fail();
  if (value.lessons.some(l => l.semesterId !== undefined && !(semesters as Semester[]).some(s => s.id === l.semesterId))) return fail();
  if (!Array.isArray(overrides) || overrides.length > 10000) return fail();
  const overrideKeys = new Set();
  for (const o of overrides) {
    if (!record(o) || !lessonIds.has(o.lessonId) || !validDate(o.date) || !validTime(o.start) || !validTime(o.end) || o.end <= o.start
      || !validText(o.title, 100, true) || !validText(o.room, 80) || !validText(o.teacher, 80) || !validText(o.notes, 2000)) return fail();
    const lesson = value.lessons.find(l => l.id === o.lessonId);
    if (lesson.weekday !== (parseDate(o.date).getDay() + 6) % 7 + 1 || overrideKeys.has(o.lessonId + ':' + o.date)) return fail();
    overrideKeys.add(o.lessonId + ':' + o.date);
  }
  const importClassExams = value.importClassExams ?? true;
  if (typeof importClassExams !== 'boolean') return fail();
  const showPersonalEventsInTimetable = value.showPersonalEventsInTimetable ?? false;
  if (typeof showPersonalEventsInTimetable !== 'boolean' || value.appointments.some(a => a.timetable !== undefined && typeof a.timetable !== 'boolean')) return fail();
  return { ...value, grades, preferences, periods, semesters, overrides, showPersonalEventsInTimetable, importClassExams } as PlannerData;
}
export function exportData(data: PlannerData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'notentracker-' + dateKey(new Date()) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
