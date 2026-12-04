import test from 'node:test';
import assert from 'node:assert/strict';
import { addSemester, semestersOn, initialData, dateKey, moveDate, weekStart, monthDays, moveMonth, occursOn, layoutEvents, validateData, remainingToday, updateLesson } from '../lib/planner.ts';
import { average, pointsGrade, requiredGrade } from '../lib/grades.ts';

test('Holidays cancel lessons and linked exams without removing private appointments; date overrides stay local', () => {
  const data = initialData();
  data.lessons = [{ id: 'l', categoryId: 'subject-0', title: 'Math', weekday: 2, start: '08:00', end: '08:45', room: 'A', teacher: '', notes: '', semesterId: 's' }];
  data.semesters = [{ id: 's', title: 'Winter', start: '2026-12-01', end: '2026-12-31' }];
  data.overrides = [{ lessonId: 'l', date: '2026-12-01', title: 'Math', start: '09:00', end: '09:45', room: 'B', teacher: '', notes: '' }];
  data.appointments = [{ ...data.lessons[0], id: 'e', date: '2026-12-01', kind: 'exam', lessonId: 'l' }, { ...data.lessons[0], id: 'p', date: '2026-12-01', kind: 'event' }];
  assert.equal(occursOn(data, '2026-12-01').find(e => e.id === 'e').room, 'B');
  assert.equal(occursOn(data, '2026-12-08')[0].room, 'A');
  assert.equal(occursOn(data, '2027-01-05').length, 0);
  data.periods = [{ id: 'h', title: 'Holiday', kind: 'holiday', start: '2026-12-01', end: '2026-12-01' }];
  assert.equal(occursOn(data, '2026-12-01').find(e => e.id === 'e').cancelled, true);
  assert.equal(occursOn(data, '2026-12-01').find(e => e.id === 'p').cancelled, false);
  assert.deepEqual(validateData(data).overrides, data.overrides);
  assert.throws(() => validateData({ ...data, periods: [{ ...data.periods[0], end: '2026-11-30' }] }));
  assert.throws(() => validateData({ ...data, overrides: [...data.overrides, ...data.overrides] }));
  assert.equal(updateLesson(data, 'l').overrides.length, 0);
});

test('Legacy plans migrate without losing lessons; malformed grades and preferences are rejected', () => {
  const old = initialData(); delete old.grades; delete old.preferences;
  const migrated = validateData(old);
  assert.deepEqual(migrated.grades, []);
  assert.equal(migrated.preferences.lessonMinutes, 45);
  assert.equal(migrated.categories.length, old.categories.length);
  assert.throws(() => validateData({ ...migrated, preferences: { ...migrated.preferences, showGrades: 'yes' } }));
  assert.throws(() => validateData({ ...migrated, grades: [{ id: 'x', categoryId: 'subject-0', title: 'Test', date: '2026-12-01', value: 7, weight: 1, notes: '' }] }));
});
test('Grade maths uses full precision, weights and configurable linear scales', () => {
  assert.equal(average([{ value: 5, weight: 2 }, { value: 4, weight: 1 }]), 14 / 3);
  assert.equal(pointsGrade(24, 30), 5);
  assert.equal(pointsGrade(80, 100, 1, 6, 80), 6);
  assert.equal(pointsGrade(30, 30, 6, 1), 1);
  assert.equal(pointsGrade(24, 30, 0, 100), 80);
  assert.equal(requiredGrade([{ value: 4, weight: 2 }], 4.5, 1), 5.5);
  assert.equal(requiredGrade([], 5, 1), 5);
  assert.equal(requiredGrade([{value: 6, weight: 0.1}], 6, 0.2), 6);
  assert.equal(requiredGrade([{value: 1, weight: 0.1}], 1, 0.2), 1);
  assert.ok(requiredGrade([{value: 5.99999, weight: 0.1}], 6, 0.2) > 6);
  assert.ok(requiredGrade([{value: 1.00001, weight: 0.1}], 1, 0.2) < 1);
  assert.equal(average([]), null);
  assert.equal(pointsGrade(1, 0), null);
  assert.equal(pointsGrade(31, 30), null);
  assert.equal(average([{ value: 4, weight: 0 }]), null);
  assert.equal(requiredGrade([], 4, 0), null);
});

const lesson = {
  id: 'math', categoryId: 'subject-0', title: 'Mathematik', weekday: 1,
  start: '08:00', end: '08:45', teacher: 'Frau Meier', room: '204', notes: '',
};
test('Weekly lessons span months and appear Monday only', () => {
  const data = { ...initialData(), lessons: [lesson] };
  assert.equal(occursOn(data, '2026-12-07').length, 1);
  assert.equal(occursOn(data, '2026-12-14').length, 1);
  assert.equal(occursOn(data, '2026-12-08').length, 0);
  assert.equal(occursOn(data, '2027-01-04').length, 1);
});
test('Cancellation affects only one occurrence and survives backup', () => {
  const data = validateData(JSON.parse(JSON.stringify({
    ...initialData(), lessons: [lesson], cancellations: [{ lessonId: 'math', date: '2026-12-07' }],
  })));
  assert.equal(occursOn(data, '2026-12-07')[0].cancelled, true);
  assert.equal(occursOn(data, '2026-12-14')[0].cancelled, false);
});
test('Local calendar arithmetic handles DST, leap dates and month ends', () => {
  assert.equal(moveDate('2026-03-28', 1), '2026-03-29');
  assert.equal(moveDate('2026-03-29', 1), '2026-03-30');
  assert.equal(moveMonth('2026-01-31', 1), '2026-02-28');
  assert.equal(moveMonth('2028-01-31', 1), '2028-02-29');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
  assert.equal(monthDays('2026-12-01').length, 42);
  assert.equal(dateKey(new Date(2026, 11, 1, 23)), '2026-12-01');
});
test('Overlapping appointments receive distinct lanes; touching appointments reuse one lane', () => {
  const make = (id, start, end) => ({ ...lesson, id, key: id, date: '2026-12-07', kind: 'lesson', cancelled: false, start, end });
  const result = layoutEvents([make('a', '08:00', '10:00'), make('b', '08:30', '09:00'), make('c', '09:00', '10:30'), make('d', '11:00', '12:00')]);
  assert.deepEqual(result.map(x => [x.event.id, x.column, x.columns]), [['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1]]);
});
test('Imports reject invalid dates, time ranges, category references and duplicate IDs', () => {
  const data = { ...initialData(), lessons: [lesson] };
  assert.doesNotThrow(() => validateData(data));
  assert.throws(() => validateData({ ...data, lessons: [{ ...lesson, weekday: 6 }] }));
  assert.throws(() => validateData({ ...data, lessons: [{ ...lesson, start: '09:00', end: '08:00' }] }));
  assert.throws(() => validateData({ ...data, lessons: [{ ...lesson, categoryId: 'missing' }] }));
  assert.throws(() => validateData({ ...data, lessons: [lesson, lesson] }));
  assert.throws(() => validateData({ ...data, appointments: [{ ...lesson, id: 'bad', kind: 'exam', date: '2026-02-30' }] }));
  assert.throws(() => validateData({ ...data, categories: [{ id: 'subject-0', name: 'Fach', color: 'url(https://other)' }] }));
});

test('Home excludes ended and cancelled entries, keeps ongoing and upcoming entries', () => {
  const data = { ...initialData(), lessons: [lesson,
    { ...lesson, id: 'ongoing', start: '08:45', end: '09:30' },
    { ...lesson, id: 'cancelled', start: '09:30', end: '10:15' },
    { ...lesson, id: 'future', start: '10:30', end: '11:15' },
  ], cancellations: [{ lessonId: 'cancelled', date: '2026-12-07' }] };
  assert.deepEqual(remainingToday(data, new Date(2026, 11, 7, 8, 45)).map(e => e.id), ['ongoing', 'future']);
  assert.deepEqual(remainingToday(data, new Date(2026, 11, 7, 11, 15)), []);
  assert.deepEqual(remainingToday(data, new Date(2026, 11, 6, 8)), []);
});

test('Linked exam replaces only its dated lesson, inherits cancellation and rejects broken links', () => {
  const exam = { ...lesson, id: 'exam', lessonId: lesson.id, title: 'Algebra', date: '2026-12-07', kind: 'exam' };
  const data = validateData({ ...initialData(), lessons: [lesson], appointments: [exam] });
  assert.equal(occursOn(data, exam.date).length, 1);
  assert.equal(occursOn(data, exam.date)[0].kind, 'exam');
  assert.equal(occursOn(data, '2026-12-14')[0].kind, 'lesson');
  const cancelled = { ...data, cancellations: [{ lessonId: lesson.id, date: exam.date }] };
  assert.equal(occursOn(cancelled, exam.date)[0].cancelled, true);
  assert.deepEqual(remainingToday(cancelled, new Date(2026, 11, 7, 8)), []);
  assert.throws(() => validateData({ ...data, appointments: [{ ...exam, lessonId: 'missing' }] }));
  assert.throws(() => validateData({ ...data, appointments: [{ ...exam, date: '2026-12-08' }] }));
  assert.throws(() => validateData({ ...data, appointments: [exam, { ...exam, id: 'duplicate' }] }));
  assert.doesNotThrow(() => validateData(JSON.parse(JSON.stringify(data))));
});

test('Linked exams follow edits and survive deleted or weekday-moved lessons without changing dates', () => {
  const exam = { ...lesson, id: 'exam', lessonId: lesson.id, title: 'Algebra', date: '2026-12-07', kind: 'exam' };
  const data = { ...initialData(), lessons: [lesson], appointments: [exam] };
  const changed = updateLesson(data, lesson.id, { ...lesson, start: '10:00', end: '10:45', room: 'B301' });
  assert.equal(changed.appointments[0].room, 'B301');
  assert.equal(occursOn(changed, exam.date)[0].start, '10:00');
  const moved = validateData(updateLesson(changed, lesson.id, { ...changed.lessons[0], weekday: 2 }));
  assert.equal(moved.appointments[0].lessonId, undefined);
  assert.equal(moved.appointments[0].date, exam.date);
  assert.equal(moved.appointments[0].start, '10:00');
  const removed = validateData(updateLesson(changed, lesson.id));
  assert.equal(removed.lessons.length, 0);
  assert.equal(removed.appointments[0].lessonId, undefined);
  assert.equal(removed.appointments[0].room, 'B301');
});

test('Semestergrenzen, Lücken, Archiv und Folgesemester erhalten historische Verknüpfungen', () => {
  const old = initialData();
  delete old.semesters;
  const base = {id:'alt',title:'Mathematik',categoryId:'subject-0',weekday:2,start:'08:00',end:'08:45',teacher:'',room:'',notes:''};
  old.lessons=[base];
  const legacy=validateData(JSON.parse(JSON.stringify(old)));
  const first={id:'a',title:'Herbst',start:'2026-12-01',end:'2026-12-08'};
  const data=addSemester(legacy,first);
  data.lessons.push({...base,id:'gebunden',semesterId:'a'});
  data.appointments.push({...base,id:'pr',kind:'exam',lessonId:'gebunden',date:'2026-12-08',notes:'Lernziele'});
  const next={id:'b',title:'Frühling',start:'2026-12-22',end:'2027-01-12'};
  const copy=validateData(addSemester(data,next,'a'));
  assert.equal(copy.lessons.length,3);
  assert.deepEqual(copy.appointments,data.appointments);
  assert.deepEqual(copy.lessons.slice(0,2),data.lessons);
  assert.notEqual(copy.lessons[2].id,'gebunden');
  assert.equal(copy.lessons[2].semesterId,'b');
  assert.deepEqual(semestersOn(copy.semesters,'2026-12-15'),[]);
  for(const date of [first.start,first.end,next.start,next.end]) assert.equal(semestersOn(copy.semesters,date).length,1);
  assert.deepEqual(occursOn(copy,'2026-12-15').map(e=>e.id),['alt']);
  assert.equal(occursOn(copy,first.start).length,2);
  assert.equal(occursOn(copy,first.end).find(e=>e.id==='pr').cancelled,false);
  assert.equal(occursOn(copy,next.start).length,2);
  assert.throws(()=>addSemester(data,{...next,start:first.end}),/überschneidet/);
  assert.doesNotThrow(()=>addSemester(data,{...next,start:moveDate(first.end,1)}));
  assert.equal(addSemester(data,next).lessons.length,2);
});
