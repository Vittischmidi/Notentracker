'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { dateKey, clock, minutes, monthDays, moveDate, moveMonth, occursOn, parseDate, weekdays, weekStart, layoutEvents, type Category, type Occurrence, type PlannerData } from '../lib/planner';
import { Icon } from './ui';
export function categoryStyle(category?: Category): CSSProperties {
  return { '--subject': category?.color || '#32725c' } as CSSProperties;
}
export function entryHeading(entry: Occurrence, data: PlannerData) {
  return entry.kind === 'exam' ? data.categories.find(c => c.id === entry.categoryId)?.name || entry.title : entry.title;
}
export function examTheme(entry: Occurrence, data: PlannerData) {
  const subject = entryHeading(entry, data);
  return entry.kind === 'exam' && entry.title !== subject && entry.title !== subject + ' Prüfung' ? entry.title : '';
}
export function readableDate(date: string, short = false) {
  return parseDate(date).toLocaleDateString('de-CH', { day: 'numeric', month: short ? 'short' : 'long', year: short ? undefined : 'numeric' });
}
export function Agenda({ entries, data, open, empty = 'Für diesen Tag ist noch nichts geplant.' }: {
  entries: Occurrence[]; data: PlannerData; open: (entry: Occurrence) => void; empty?: string;
}) {
  if (!entries.length) return <div className="empty-inline"><Icon name="calendar" /><p>{empty}</p></div>;
  return <div className="agenda-list">{entries.map(entry => {
    const category = data.categories.find(c => c.id === entry.categoryId);
    return <button key={entry.key} className={'agenda-entry ' + (entry.cancelled ? 'cancelled' : '')} style={categoryStyle(category)} onClick={() => open(entry)}>
      <span className="agenda-time">{entry.start}<small>{entry.end}</small></span>
      <span className="subject-stroke" />
      <span className="agenda-copy"><strong>{entryHeading(entry, data)}</strong>{examTheme(entry, data) && <small>{examTheme(entry, data)}</small>}<small>{entry.cancelled ? 'Ausgefallen' : [category?.name, entry.room].filter(Boolean).join(' · ')}</small></span>
      {entry.kind === 'exam' && <span className="small-tag">Prüfung</span>}<Icon name="right" size={15} />
    </button>;
  })}</div>;
}
function TimeGrid({ dates, entries, data, now, open, mobileDay, focusDate, add }: {
  dates: string[]; entries: Occurrence[]; data: PlannerData; now: Date; open: (entry: Occurrence) => void; mobileDay: boolean; focusDate: string; add: (date: string, kind: 'exam') => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const today = dateKey(now);
  const current = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const showsToday = dates.includes(today);
  const firstMinute = Math.min(7 * 60, showsToday ? Math.floor(current / 60) * 60 : 7 * 60, ...entries.map(e => Math.floor(minutes(e.start) / 60) * 60));
  const lastMinute = Math.max(19 * 60, showsToday ? Math.min(24 * 60, Math.floor(current / 60) * 60 + 60) : 19 * 60, ...entries.map(e => Math.ceil(minutes(e.end) / 60) * 60));
  const scale = 1.3;
  const height = (lastMinute - firstMinute) * scale;
  useEffect(() => {
    const firstEntry = entries.filter(e => !mobileDay || e.date === focusDate).sort((a, b) => a.start.localeCompare(b.start))[0];
    const target = showsToday ? Math.max(firstMinute, current - 60) : firstEntry ? minutes(firstEntry.start) : 8 * 60;
    if (scroll.current) scroll.current.scrollTop = Math.max(0, (target - firstMinute) * scale - 30);
    // Scroll once when navigating; edits preserve the user's current position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDate, mobileDay, firstMinute]);
  return <div className="time-scroll" ref={scroll} tabIndex={0} aria-label="Zeitplan, vertikal scrollbar">
    <div className="time-inner" style={{ '--days': dates.length } as CSSProperties}>
      <div className="time-head"><span>Zeit</span>{dates.map(d => <div key={d} className={d === today ? 'is-today' : ''}><span>{weekdays[(parseDate(d).getDay() + 6) % 7].slice(0, 2)}</span><b>{parseDate(d).getDate()}</b><button className="icon-button" aria-label={'Eintrag hinzufügen am ' + readableDate(d)} onClick={() => add(d, 'exam')}><Icon name="plus" size={14} /></button>{d === today && <small className="current-clock">{clock(Math.floor(current))}</small>}</div>)}</div>
      <div className="time-body" style={{ height }}>
        <div className="time-axis">{Array.from({ length: (lastMinute - firstMinute) / 60 }, (_, i) => <span key={i} style={{ top: i * 60 * scale }}>{clock(firstMinute + i * 60)}</span>)}</div>
        {dates.map(date => <div className="time-column" key={date} style={{ backgroundSize: '100% ' + (60 * scale) + 'px' }}>
          {layoutEvents(entries.filter(e => e.date === date)).filter(item => item.columns < 5).map(({ event, column, columns }) => {
            const category = data.categories.find(c => c.id === event.categoryId);
            const blockHeight = (minutes(event.end) - minutes(event.start)) * scale;
            return <button key={event.key} className={'time-event ' + (event.cancelled ? 'cancelled' : '') + (event.kind === 'exam' ? ' exam-block' : '')}
              style={{ ...categoryStyle(category), top: (minutes(event.start) - firstMinute) * scale, height: Math.max(2, blockHeight - 2), left: 'calc(' + column / columns * 100 + '% + 2px)', width: 'calc(' + 100 / columns + '% - 4px)' }}
              aria-label={event.title + ', ' + event.start + ' bis ' + event.end + (event.cancelled ? ', ausgefallen' : '')}
              title={[event.title, event.start + '–' + event.end, event.teacher, event.room].filter(Boolean).join(' · ')} onClick={() => open(event)}>
              <strong>{event.cancelled ? 'Ausfall · ' : ''}{entryHeading(event, data)}</strong>
              {event.kind === 'exam' && <small>Prüfung</small>}{examTheme(event, data) && <small>{examTheme(event, data)}</small>}
              {blockHeight > 35 && <small>{event.start}–{event.end}{event.room ? ' · ' + event.room : ''}</small>}
              {blockHeight > 65 && <small>{event.teacher}</small>}
            </button>;
          })}
          {layoutEvents(entries.filter(e => e.date === date)).some(item => item.columns >= 5) && <details style={{position:'relative',zIndex:2}}><summary>Einträge anzeigen</summary><Agenda entries={entries.filter(e => e.date === date)} data={data} open={open} /></details>}
          {date === today && <div className="now-line" style={{ top: (current - firstMinute) * scale }} aria-label={'Aktuelle Zeit ' + clock(Math.floor(current))} />}
        </div>)}
      </div>
    </div>
  </div>;
}
export function CalendarView({ data, now, timetable, open, add, selected, setSelected, mode, setView, canEdit = true }: {
  data: PlannerData; now: Date; timetable: boolean; open: (entry: Occurrence) => void;
  add: (date: string, kind: 'lesson' | 'exam' | 'event') => void; canEdit?: boolean;
  selected: string; setSelected: (date: string) => void; mode?: 'day' | 'week' | 'month'; setView: (mode: 'day' | 'week' | 'month') => void;
}) {
  const preferred = mode ?? (timetable ? data.preferences.timetableView : data.preferences.calendarView);
  const view = timetable && preferred === 'month' ? 'week' : preferred;
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 700px)');
    const update = () => setCompact(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const start = weekStart(selected);
  const week = Array.from({ length: timetable ? 5 : 7 }, (_, i) => moveDate(start, i));
  const focus = timetable && !week.includes(selected) ? week[0] : selected;
  const onlyDay = view === 'day' || (!timetable && compact && view === 'week');
  const shownDates = onlyDay ? [focus] : week;
  const examEntries = (date: string) => occursOn(data, date).filter(e => e.kind !== 'lesson');
  const occurrences = shownDates.flatMap(d => occursOn(data, d)).filter(e => timetable ? e.kind === 'lesson' : e.kind !== 'lesson');
  const title = view === 'month'
    ? parseDate(selected).toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })
    : view === 'day' ? readableDate(focus, true) : readableDate(week[0], true) + ' – ' + readableDate(week[week.length - 1], true);
  function navigate(direction: number) {
    let next = view === 'month' ? moveMonth(selected, direction) : moveDate(focus, direction * (view === 'day' ? 1 : 7));
    if (timetable && view === 'day') while ([0, 6].includes(parseDate(next).getDay())) next = moveDate(next, direction);
    setSelected(next);
  }
  return <section className="calendar-view">
    <div className="calendar-toolbar">
      <div className="date-controls"><button className="icon-button" aria-label="Vorheriger Zeitraum" onClick={() => navigate(-1)}><Icon name="left" /></button><strong>{title}</strong><button className="icon-button" aria-label="Nächster Zeitraum" onClick={() => navigate(1)}><Icon name="right" /></button></div>
      <div className="view-controls"><button onClick={() => setSelected(dateKey(now))}>Heute</button><div className="segmented" aria-label={timetable ? 'Stundenplanansicht' : 'Kalenderansicht'}>{(['day', 'week', 'month'] as const).filter(mode => !timetable || mode !== 'month').map((mode, i) => <button key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>{['Tag', 'Woche', 'Monat'][i]}</button>)}</div></div>
    </div>
    {((timetable && view === 'day') || (!timetable && view === 'week' && compact)) && <div className="week-picker" style={{ '--days': week.length } as CSSProperties}>{week.map(d => <button key={d} aria-pressed={d === focus} onClick={() => setSelected(d)}><small>{weekdays[(parseDate(d).getDay() + 6) % 7].slice(0, 2)}</small><b>{parseDate(d).getDate()}</b><i className={d === dateKey(now) ? 'today-dot' : ''} /></button>)}</div>}
    {!timetable && <p className="hint calendar-hint">Dein persönlicher Kalender. Private Termine bleiben bei dir.</p>}
    {timetable ? <CompactTimetable mobileWeek={compact && view === 'week'} chooseDay={date => { setSelected(date); setView('day'); }} dates={shownDates} data={data} now={now} open={open} week={view === 'week'} /> : view === 'month' ? <div className="month-and-agenda">
      <div className="month-grid">
        {weekdays.map(day => <span className="month-weekday" key={day}>{day.slice(0, 2)}</span>)}
        {monthDays(selected).map(day => {
          const entries = examEntries(day);
          return <button key={day} className={'month-day ' + (day.slice(0, 7) !== selected.slice(0, 7) ? 'other-month ' : '') + (day === dateKey(now) ? 'today ' : '')} aria-pressed={day === selected} aria-label={readableDate(day) + ', ' + entries.length + ' Einträge'} onClick={() => setSelected(day)}>
            <span className="day-number">{parseDate(day).getDate()}</span>
            <span className="month-event-list">{entries.slice(0, 2).map(entry => <span key={entry.key} className={'month-event ' + (entry.cancelled ? 'cancelled' : '')} style={categoryStyle(data.categories.find(c => c.id === entry.categoryId))}><i /> <span>{entryHeading(entry, data)}{entry.kind === 'exam' && ' · Prüfung'}</span></span>)}{entries.length > 2 && <small className="more-events">+{entries.length - 2}</small>}</span>
          </button>;
        })}
      </div>
      <div className="month-agenda"><div className="section-title"><h2>{readableDate(selected, true)}</h2><button className="icon-button" aria-label="Eintrag am ausgewählten Tag hinzufügen" onClick={() => add(selected, 'exam')}><Icon name="plus" /></button></div><Agenda data={data} entries={examEntries(selected)} open={open} empty="Keine Termine an diesem Tag." /></div>
    </div> : <TimeGrid add={add} dates={shownDates} entries={occurrences} data={data} now={now} open={open} mobileDay={onlyDay} focusDate={focus} />}
  </section>;
}
function CompactTimetable({ dates, data, now, open, week, mobileWeek, chooseDay }: { mobileWeek: boolean; chooseDay: (date:string) => void; dates: string[]; data: PlannerData; now: Date; open: (entry: Occurrence) => void; week: boolean }) {
  const today = dateKey(now), current = now.getHours() * 60 + now.getMinutes();
  const days = dates.map(date => ({ date, entries: occursOn(data, date).filter(e => (e.kind === 'lesson' || e.kind === 'exam' || data.appointments.find(a => a.id === e.id)?.timetable || data.showPersonalEventsInTimetable) && (data.preferences.showCancelled || !e.cancelled)) }));
  const first = 6 * 60;
  const last = 17 * 60;
  const scale = 1;
  const ticks = [first, ...Array.from({ length: 24 }, (_, i) => i * 60).filter(t => t > first + 15 && t < last - 15), last];
  if (mobileWeek) return <section className="whole-week week-agenda" aria-label="Wochenagenda">
    {days.map(({date,entries}) => {
      const periods = data.periods.filter(p => p.start <= date && p.end >= date);
      const visible = periods.length ? entries.filter(e => !e.cancelled) : entries;
      return <article key={date} className="compact-day">
        <button className="agenda-day" aria-label={'Tagesansicht '+readableDate(date)} onClick={() => chooseDay(date)}>
          {weekdays[(parseDate(date).getDay()+6)%7]} · {readableDate(date,true)}
        </button>
        {periods.map(p => <span key={p.id} className="day-status">{p.title}</span>)}
        {visible.length ? visible.map(e => <button key={e.key} className="agenda-item" onClick={() => open(e)}
          aria-label={e.title+', '+e.start+' bis '+e.end+(e.cancelled ? ', ausgefallen' : '')}>
          <span>{e.start}–{e.end}</span><strong>{entryHeading(e,data)}</strong>
          {e.kind === 'exam' && <small>Prüfung</small>}{e.cancelled && <small>Ausgefallen</small>}
        </button>) : <small>Keine anstehenden Einträge</small>}
      </article>;
    })}
  </section>;
  return <div className={'compact-timetable ' + (week ? 'whole-week' : 'single-day')}>
    {days.map(({ date, entries: dayEntries }) => {
      const closed = data.periods.some(p => p.start <= date && p.end >= date);
      const hidden = closed ? dayEntries.filter(e => e.cancelled) : [];
      const entries = closed ? dayEntries.filter(e => !e.cancelled) : dayEntries;
      const crowded = layoutEvents(entries).some(item => item.columns >= 5);
      return <article className={'compact-day ' + (date === today ? 'today-column' : '')} key={date}>
        <header>{week && <button className="week-day-jump" onClick={() => chooseDay(date)} aria-label={'Tagesansicht '+readableDate(date)}>{weekdays[(parseDate(date).getDay()+6)%7].slice(0,2)} {parseDate(date).getDate()}.</button>}<h2>{weekdays[(parseDate(date).getDay() + 6) % 7]}</h2><span>{readableDate(date, true)}</span></header>
        <div className="day-status" hidden={!days.some(day => data.periods.some(p => p.start <= day.date && p.end >= day.date))}>{data.periods.filter(p => p.start <= date && p.end >= date).map(p => <span key={p.id}>{p.title}</span>)}</div>
        {!!hidden.length && <details><summary>{hidden.length} ausgefallene Einträge</summary><Agenda entries={hidden} data={data} open={open} /></details>}
        {crowded && <details><summary>{entries.length} Einträge anzeigen</summary><Agenda entries={entries} data={data} open={open} /></details>}
        {!crowded && (!closed || !!entries.length) && <div className="lesson-track" style={{ height: (last - first) * scale }}>
          {ticks.map(t => <div className="track-tick" key={t} style={{ top: (t - first) * scale }}><span>{clock(t)}</span></div>)}
          {layoutEvents(entries.filter(e => minutes(e.end) > first && minutes(e.start) < last)).map(({ event: entry, column, columns }) => {
            const duration = minutes(entry.end) - minutes(entry.start);
            const running = !entry.cancelled && date === today && minutes(entry.start) <= current && minutes(entry.end) > current;
            return <button key={entry.key} className={'compact-lesson proportional-lesson ' + (entry.cancelled ? 'cancelled ' : '') + (running ? 'running ' : '') + (duration < 25 ? 'short-lesson' : '')}
              style={{ ...categoryStyle(data.categories.find(c => c.id === entry.categoryId)), top: (Math.max(first, minutes(entry.start)) - first) * scale, height: (Math.min(last, minutes(entry.end)) - Math.max(first, minutes(entry.start))) * scale, left: column / columns * 100 + '%', width: 'calc(' + 100 / columns + '% - 2px)' }}
              onClick={() => open(entry)} aria-label={entry.title + ', ' + entry.start + ' bis ' + entry.end + (entry.cancelled ? ', ausgefallen' : '')}
              title={[entry.title, entry.start + '–' + entry.end, entry.room, entry.teacher].filter(Boolean).join(' · ')}>
              {duration >= 25 && <span className="lesson-info"><strong>{entry.cancelled ? 'Ausfall · ' : ''}{entryHeading(entry, data)}</strong>{entry.kind === 'exam' && <small>Prüfung</small>}{examTheme(entry, data) && <small>{examTheme(entry, data)}</small>}<small>{entry.start}–{entry.end}{entry.room ? ' · ' + entry.room : ''}</small>{duration >= 65 && <small>{entry.teacher}</small>}</span>}
            </button>;
          })}
          {date === today && current >= first && current <= last && <div className="now-line" style={{ top: (current - first) * scale }} aria-label={'Aktuelle Zeit ' + clock(current)}><span className="track-now-label">{clock(current)}</span></div>}
        </div>}
        {entries.filter(e => minutes(e.start) < first || minutes(e.end) > last).map(e => <button className="outside-hours" key={e.key} onClick={() => open(e)}>{e.start} bis {e.end} · {e.title} (ausserhalb des Rasters)</button>)}
        {date === today && (current < first || current > last) && <div className="compact-now" aria-label={'Aktuelle Zeit ' + clock(current)}><i /><span>{clock(current)} · Jetzt</span></div>}
        {entries.some(e => minutes(e.end) - minutes(e.start) < 25) && <div className="short-lesson-details"><p className="hint">Kurze Einträge</p>{entries.filter(e => minutes(e.end) - minutes(e.start) < 25).map(entry => <button key={entry.key} style={categoryStyle(data.categories.find(c => c.id === entry.categoryId))} onClick={() => open(entry)} aria-label={'Details: ' + entry.title}><span className="subject-dot" /><span><strong>{entry.title}</strong><small>{entry.start}–{entry.end} · {minutes(entry.end) - minutes(entry.start)} Min.{entry.cancelled ? ' · Ausgefallen' : ''}</small></span><Icon name="right" size={14} /></button>)}</div>}
      </article>;
    })}
  </div>;
}
