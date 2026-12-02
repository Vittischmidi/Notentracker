'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { dateKey, clock, minutes, monthDays, moveDate, moveMonth, occursOn, parseDate, weekdays, weekStart, layoutEvents, type Category, type Occurrence, type PlannerData } from '../lib/planner';
import { Icon } from './ui';
export function categoryStyle(category?: Category): CSSProperties {
  return { '--subject': category?.color || '#32725c' } as CSSProperties;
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
      <span className="agenda-copy"><strong>{entry.title}</strong><small>{entry.cancelled ? 'Ausgefallen' : [category?.name, entry.room].filter(Boolean).join(' · ')}</small></span>
      {entry.kind === 'exam' && <span className="small-tag">Prüfung</span>}<Icon name="right" size={15} />
    </button>;
  })}</div>;
}
function TimeGrid({ dates, entries, data, now, open, mobileDay, focusDate }: {
  dates: string[]; entries: Occurrence[]; data: PlannerData; now: Date; open: (entry: Occurrence) => void; mobileDay: boolean; focusDate: string;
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
      <div className="time-head"><span>Zeit</span>{dates.map(d => <div key={d} className={d === today ? 'is-today' : ''}><span>{weekdays[(parseDate(d).getDay() + 6) % 7].slice(0, 2)}</span><b>{parseDate(d).getDate()}</b>{d === today && <small className="current-clock">{clock(Math.floor(current))}</small>}</div>)}</div>
      <div className="time-body" style={{ height }}>
        <div className="time-axis">{Array.from({ length: (lastMinute - firstMinute) / 60 }, (_, i) => <span key={i} style={{ top: i * 60 * scale }}>{clock(firstMinute + i * 60)}</span>)}</div>
        {dates.map(date => <div className="time-column" key={date} style={{ backgroundSize: '100% ' + (60 * scale) + 'px' }}>
          {layoutEvents(entries.filter(e => e.date === date)).map(({ event, column, columns }) => {
            const category = data.categories.find(c => c.id === event.categoryId);
            const blockHeight = (minutes(event.end) - minutes(event.start)) * scale;
            return <button key={event.key} className={'time-event ' + (event.cancelled ? 'cancelled' : '') + (event.kind === 'exam' ? ' exam-block' : '')}
              style={{ ...categoryStyle(category), top: (minutes(event.start) - firstMinute) * scale, height: Math.max(2, blockHeight - 2), left: 'calc(' + column / columns * 100 + '% + 2px)', width: 'calc(' + 100 / columns + '% - 4px)' }}
              aria-label={event.title + ', ' + event.start + ' bis ' + event.end + (event.cancelled ? ', ausgefallen' : '')}
              title={[event.title, event.start + '–' + event.end, event.teacher, event.room].filter(Boolean).join(' · ')} onClick={() => open(event)}>
              <strong>{event.cancelled ? 'Ausfall · ' : event.kind === 'exam' ? 'Prüfung · ' : ''}{event.title}</strong>
              {blockHeight > 35 && <small>{event.start}–{event.end}{event.room ? ' · ' + event.room : ''}</small>}
              {blockHeight > 65 && <small>{event.teacher}</small>}
            </button>;
          })}
          {date === today && <div className="now-line" style={{ top: (current - firstMinute) * scale }} aria-label={'Aktuelle Zeit ' + clock(Math.floor(current))} />}
        </div>)}
      </div>
    </div>
  </div>;
}
export function CalendarView({ data, now, timetable, open, add, showClass }: {
  data: PlannerData; now: Date; timetable: boolean; open: (entry: Occurrence) => void;
  add: (date: string, kind: 'lesson' | 'exam') => void; showClass: () => void;
}) {
  const [selected, setSelected] = useState(dateKey(now));
  const [view, setView] = useState<'day' | 'week' | 'month'>(timetable ? data.preferences.timetableView : data.preferences.calendarView);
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
  const examEntries = (date: string) => occursOn(data, date).filter(e => e.kind === 'exam');
  const occurrences = shownDates.flatMap(d => occursOn(data, d)).filter(e => timetable ? e.kind === 'lesson' : e.kind === 'exam');
  const title = view === 'month'
    ? parseDate(selected).toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })
    : view === 'day' ? readableDate(focus, true) : readableDate(week[0], true) + ' – ' + readableDate(week[week.length - 1], true);
  function navigate(direction: number) {
    let next = view === 'month' ? moveMonth(selected, direction) : moveDate(focus, direction * (view === 'day' ? 1 : 7));
    if (timetable && view === 'day') while ([0, 6].includes(parseDate(next).getDay())) next = moveDate(next, direction);
    setSelected(next);
  }
  return <section className="calendar-view">
    {timetable && <button className="class-link" onClick={showClass}><span className="class-icon"><Icon name="class" /></span><span><strong>{data.className || 'Meine Klasse'}</strong><small>Klassenverknüpfung · Vorschau</small></span><Icon name="right" size={17} /></button>}
    <div className="calendar-toolbar">
      <div className="date-controls"><button className="icon-button" aria-label="Vorheriger Zeitraum" onClick={() => navigate(-1)}><Icon name="left" /></button><strong>{title}</strong><button className="icon-button" aria-label="Nächster Zeitraum" onClick={() => navigate(1)}><Icon name="right" /></button></div>
      <div className="view-controls"><button onClick={() => setSelected(dateKey(now))}>Heute</button><div className="segmented" aria-label={timetable ? 'Stundenplanansicht' : 'Kalenderansicht'}>{(['day', 'week', 'month'] as const).filter(mode => !timetable || mode !== 'month').map((mode, i) => <button key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>{['Tag', 'Woche', 'Monat'][i]}</button>)}</div></div>
    </div>
    {((timetable && view === 'day') || (!timetable && view === 'week' && compact)) && <div className="week-picker" style={{ '--days': week.length } as CSSProperties}>{week.map(d => <button key={d} aria-pressed={d === focus} onClick={() => setSelected(d)}><small>{weekdays[(parseDate(d).getDay() + 6) % 7].slice(0, 2)}</small><b>{parseDate(d).getDate()}</b><i className={d === dateKey(now) ? 'today-dot' : ''} /></button>)}</div>}
    {!timetable && <p className="hint calendar-hint">Nur Prüfungen · Lektionen findest du im Stundenplan.</p>}
    {timetable ? <CompactTimetable dates={shownDates} data={data} now={now} open={open} week={view === 'week'} /> : view === 'month' ? <div className="month-and-agenda">
      <div className="month-grid">
        {weekdays.map(day => <span className="month-weekday" key={day}>{day.slice(0, 2)}</span>)}
        {monthDays(selected).map(day => {
          const entries = examEntries(day);
          return <button key={day} className={'month-day ' + (day.slice(0, 7) !== selected.slice(0, 7) ? 'other-month ' : '') + (day === dateKey(now) ? 'today ' : '')} aria-pressed={day === selected} aria-label={readableDate(day) + ', ' + entries.length + ' Einträge'} onClick={() => setSelected(day)}>
            <span className="day-number">{parseDate(day).getDate()}</span>
            <span className="month-event-list">{entries.slice(0, 2).map(entry => <span key={entry.key} className={'month-event ' + (entry.cancelled ? 'cancelled' : '')} style={categoryStyle(data.categories.find(c => c.id === entry.categoryId))}><i /> <span>{entry.title}</span></span>)}{entries.length > 2 && <small className="more-events">+{entries.length - 2}</small>}</span>
          </button>;
        })}
      </div>
      <div className="month-agenda"><div className="section-title"><h2>{readableDate(selected, true)}</h2><button className="icon-button" aria-label="Prüfung am ausgewählten Tag hinzufügen" onClick={() => add(selected, 'exam')}><Icon name="plus" /></button></div><Agenda data={data} entries={examEntries(selected)} open={open} empty="Keine Prüfung an diesem Tag." /></div>
    </div> : <TimeGrid dates={shownDates} entries={occurrences} data={data} now={now} open={open} mobileDay={onlyDay} focusDate={focus} />}
    <button className="primary calendar-add" onClick={() => add(focus, timetable ? 'lesson' : 'exam')}><Icon name="plus" size={17} />{timetable ? 'Lektion hinzufügen' : 'Prüfung hinzufügen'}</button>
  </section>;
}
function CompactTimetable({ dates, data, now, open, week }: { dates: string[]; data: PlannerData; now: Date; open: (entry: Occurrence) => void; week: boolean }) {
  const today = dateKey(now), current = now.getHours() * 60 + now.getMinutes();
  return <div className={'compact-timetable ' + (week ? 'whole-week' : 'single-day')}>
    {dates.map(date => {
      const entries = occursOn(data, date).filter(e => e.kind === 'lesson' && (data.preferences.showCancelled || !e.cancelled));
      const active = entries.some(e => minutes(e.start) <= current && minutes(e.end) > current);
      const gapIndex = date === today && !active ? entries.findIndex(e => minutes(e.start) > current) : -2;
      const marker = <div className="compact-now" aria-label={'Aktuelle Zeit ' + clock(current)}><i /><span>{clock(current)} · Jetzt</span></div>;
      return <article className={'compact-day ' + (date === today ? 'today-column' : '')} key={date}>
        <header><h2>{weekdays[(parseDate(date).getDay() + 6) % 7]}</h2><span>{readableDate(date, true)}</span></header>
        {!entries.length && <p className="hint timetable-empty">Noch keine Lektionen</p>}
        {entries.map((entry, index) => {
          const running = date === today && minutes(entry.start) <= current && minutes(entry.end) > current;
          return <div key={entry.key}>{gapIndex === index && marker}<button className={'compact-lesson ' + (entry.cancelled ? 'cancelled ' : '') + (running ? 'running' : '')} style={categoryStyle(data.categories.find(c => c.id === entry.categoryId))} onClick={() => open(entry)} aria-label={entry.title + ', ' + entry.start + ' bis ' + entry.end + (entry.cancelled ? ', ausgefallen' : '')}>
            <span className="lesson-time">{entry.start}<small>{entry.end}</small></span><span className="lesson-info"><strong>{entry.title}</strong><small>{entry.cancelled ? 'Ausgefallen' : [entry.room, entry.teacher].filter(Boolean).join(' · ') || 'Details öffnen'}</small></span>
            {running && <span className="lesson-position" style={{ top: (current - minutes(entry.start)) / (minutes(entry.end) - minutes(entry.start)) * 100 + '%' }} aria-label={'Aktuelle Zeit ' + clock(current)} />}
          </button></div>;
        })}
        {gapIndex === -1 && marker}
      </article>;
    })}
  </div>;
}
