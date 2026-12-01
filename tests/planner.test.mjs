import test from 'node:test';
import assert from 'node:assert/strict';
import { initialData, dateKey, moveDate, weekStart, monthDays, moveMonth, occursOn, layoutEvents, validateData } from '../lib/planner.ts';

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
