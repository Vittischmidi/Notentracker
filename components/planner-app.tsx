'use client';
import { useEffect, useState } from 'react';
import { dateKey, moveDate, occursOn, parseDate, remainingToday, type Occurrence, type PlannerData } from '../lib/planner';
import { usePlanner } from '../lib/use-planner';
import { Agenda, CalendarView, entryHeading, examTheme, categoryStyle, readableDate } from './calendar';
import { Editor, type EditorRequest } from './editor';
import { Settings, ClassPreview, type Theme } from './settings';
import { Icon, Modal, type IconName } from './ui';
import { Grades, GradeSummary } from './grades';
type Page = 'home' | 'calendar' | 'schedule' | 'grades' | 'settings';
const navigation: { id: Page; name: string; icon: IconName }[] = [
  { id: 'home', name: 'Home', icon: 'home' }, { id: 'calendar', name: 'Kalender', icon: 'calendar' },
  { id: 'schedule', name: 'Stundenplan', icon: 'schedule' }, { id: 'grades', name: 'Noten', icon: 'grades' }, { id: 'settings', name: 'Einstellungen', icon: 'settings' },
];
export default function PlannerApp() {
  const { data, ready, error, setError, save } = usePlanner();
  const [selectedDate, setSelectedDate] = useState('');
  const [calendarMode, setCalendarMode] = useState<'day' | 'week' | 'month'>();
  const [page, setPage] = useState<Page>('home');
  const [now, setNow] = useState<Date | null>(null);
  const [theme, setThemeState] = useState<Theme>('system');
  const [editor, setEditor] = useState<EditorRequest | null>(null);
  const [detail, setDetail] = useState<Occurrence | null>(null);
  const [classOpen, setClassOpen] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 15000);
    try {
      const stored = localStorage.getItem('notentracker.theme');
      if (stored === 'light' || stored === 'dark' || stored === 'system') setThemeState(stored);
    } catch { /* The planner reports storage failures on save. */ }
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme; };
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [theme]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timeout);
  }, [notice]);
  function setTheme(value: Theme) {
    setThemeState(value);
    try { localStorage.setItem('notentracker.theme', value); } catch { setError('Die Darstellung wurde geändert, konnte aber nicht gespeichert werden.'); }
  }
  function persist(next: PlannerData, restore = false) {
    const success = save(next, restore);
    if (success) setNotice('Auf diesem Gerät gespeichert');
    return success;
  }
  function add(date: string, kind: 'lesson' | 'exam' | 'event') {
    setEditor({ kind, date, weekday: (parseDate(date).getDay() + 6) % 7 + 1 });
  }
  function changePage(next: Page) {
    setPage(next);
    document.querySelector('.main-scroll')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }
  if (!ready || !now) return <div className="boot"><span className="brand-mark">N</span><p>Dein Plan wird geladen …</p></div>;
  const today = dateKey(now);
  const time = now.toTimeString().slice(0, 5);
  const remaining = remainingToday(data, now);
  const upcomingDates = new Set([...Array.from({ length: 8 }, (_, i) => moveDate(today, i)), ...data.appointments.filter(a => a.date >= today).map(a => a.date)]);
  const upcoming = [...upcomingDates].flatMap(date => occursOn(data, date)).filter(e => !e.cancelled && (e.date > today || e.end > time)).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const nextEntry = upcoming[0];
  const selectedDetail = detail ? occursOn(data, detail.date).find(e => e.key === detail.key) : undefined;
  return <div className="app-shell" data-reduce-motion={data.preferences.reduceMotion}>
    <aside className="sidebar"><div className="brand"><span className="brand-mark">N</span><span>Notentracker</span></div><p className="workspace-label">DEIN SCHULALLTAG</p><nav aria-label="Hauptnavigation">{navigation.map(item => <button key={item.id} aria-label={item.name} title={item.name} aria-current={page === item.id ? 'page' : undefined} onClick={() => changePage(item.id)}><Icon name={item.icon} /><span>{item.name}</span></button>)}</nav><div className="sidebar-bottom"><span className="avatar"><Icon name="user" size={17} /></span><div><strong>Mein Planer</strong><small>Auf diesem Gerät</small></div></div></aside>
    <div className="main-shell"><header className="app-topbar"><div className="mobile-brand"><span className="brand-mark">N</span><b>Notentracker</b></div><div className="desktop-breadcrumb">Mein Planer <span>/</span> {navigation.find(n => n.id === page)?.name}</div><span className="storage-indicator"><i />{error ? 'Speicherhinweis' : 'Lokaler Plan'}</span></header>
      <main className={'main-scroll page-' + page}>
        {error && <div className="error global-error" role="alert">{error}<button className="icon-button" onClick={() => setError('')} aria-label="Meldung schliessen"><Icon name="close" size={16} /></button></div>}
        <div className="page-heading"><div><p className="eyebrow">{page === 'home' ? now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }) : page === 'schedule' ? 'Montag bis Freitag' : 'Dein persönlicher Plan'}</p><h1>{page === 'home' ? 'Dein Tag. Dein Überblick.' : navigation.find(n => n.id === page)?.name}</h1></div>{page !== 'settings' && page !== 'grades' && <button className="primary top-add" aria-label={page === 'schedule' ? 'Lektion hinzufügen' : 'Prüfung hinzufügen'} onClick={() => add(page === 'home' ? today : selectedDate || today, page === 'schedule' ? 'lesson' : 'exam')}><Icon name="plus" size={18} /><span>{page === 'schedule' ? 'Lektion' : 'Prüfung'}</span></button>}</div>
        <div key={page} className="page-content">
          {page === 'home' && <>
            <div className="home-grid">
              <article className="hero-card clock-card"><div className="hero-orbit" /><p className="eyebrow">{now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><time className="dashboard-clock">{time}</time>
                {nextEntry ? <button className="up-next" onClick={() => setDetail(nextEntry)}><span><small>{nextEntry.date === today && nextEntry.start <= time ? 'Jetzt' : 'Als Nächstes'} · {readableDate(nextEntry.date, true)} · {nextEntry.start}</small><strong>{entryHeading(nextEntry, data)}</strong>{nextEntry.kind === 'exam' && <small>Prüfung</small>}{examTheme(nextEntry, data) && <small>{examTheme(nextEntry, data)}</small>}<small>{[nextEntry.room, nextEntry.teacher].filter(Boolean).join(' · ') || 'Details ansehen'}</small></span><Icon name="right" size={18} /></button> : <p>Freier Kopf. Dein nächster Eintrag erscheint hier.</p>}
              </article>
              {data.preferences.showStats && <div className="stats-grid"><article className="stat-card sage"><Icon name="schedule" /><strong>{remaining.filter(e => e.kind === 'lesson').length}</strong><span>Lektionen noch heute</span></article><article className="stat-card lilac"><Icon name="calendar" /><strong>{upcoming.filter(a => a.date <= moveDate(today, 6) && a.kind === 'exam').length}</strong><span>Prüfungen in 7 Tagen</span></article></div>}
              <article className="card today-card"><div className="section-title"><h2>Ab jetzt anstehend</h2><span className="time-label"><Icon name="clock" size={14} />{time}</span></div><p className="hint upcoming-hint">Laufend und als Nächstes · heute</p><Agenda entries={remaining} data={data} open={setDetail} empty="Für heute steht nichts mehr an. Deinen nächsten Eintrag siehst du oben." /><button className="text-button" onClick={() => changePage('calendar')}>Kalender öffnen <Icon name="right" size={15} /></button></article>
              {data.preferences.showGrades && <GradeSummary data={data} open={() => changePage('grades')} />}
            </div>
          </>}
          {(page === 'calendar' || page === 'schedule') && <CalendarView addExam={entry => setEditor({ kind: 'exam', date: entry.date, weekday: (parseDate(entry.date).getDay() + 6) % 7 + 1, lessonId: entry.id })} selected={selectedDate || today} setSelected={setSelectedDate} mode={calendarMode} setView={setCalendarMode} data={data} now={now} timetable={page === 'schedule'} open={setDetail} add={add} showClass={() => setClassOpen(true)} />}
          {page === 'settings' && <Settings data={data} save={persist} theme={theme} setTheme={setTheme} storageError={error} />}
          {page === 'grades' && <Grades data={data} save={persist} storageError={error} />}
        </div>
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Mobile Navigation">{navigation.map(item => <button key={item.id} aria-label={item.name} title={item.name} aria-current={page === item.id ? 'page' : undefined} onClick={() => changePage(item.id)}><Icon name={item.icon} size={21} /><span>{item.name}</span></button>)}</nav>
    {notice && <div className="toast" role="status"><Icon name="check" size={16} />{notice}</div>}
    {editor && <Editor data={data} request={editor} onSave={persist} storageError={error} close={() => setEditor(null)} />}
    {selectedDetail && !editor && <Modal title={selectedDetail.kind === 'lesson' ? 'Lektion' : selectedDetail.kind === 'exam' ? 'Prüfung' : 'Termin'} close={() => setDetail(null)}>
      <div className="detail-banner" style={categoryStyle(data.categories.find(c => c.id === selectedDetail.categoryId))}><span className="category-name">{data.categories.find(c => c.id === selectedDetail.categoryId)?.name}</span><h3>{entryHeading(selectedDetail, data)}</h3>{examTheme(selectedDetail, data) && <p>{examTheme(selectedDetail, data)}</p>}{selectedDetail.cancelled && <span className="small-tag">Ausgefallen</span>}</div>
      <dl className="detail-list"><div><dt><Icon name="calendar" />Datum</dt><dd>{readableDate(selectedDetail.date)}</dd></div><div><dt><Icon name="clock" />Zeit</dt><dd>{selectedDetail.start}–{selectedDetail.end}</dd></div>{selectedDetail.teacher && <div><dt><Icon name="user" />Lehrperson</dt><dd>{selectedDetail.teacher}</dd></div>}{selectedDetail.room && <div><dt><Icon name="pin" />Ort</dt><dd>{selectedDetail.room}</dd></div>}</dl>
      {selectedDetail.notes && <div className="notes"><h4>Notizen</h4><p>{selectedDetail.notes}</p></div>}
      {selectedDetail.lessonId && <p className="hint linked-detail">Mit einer Wochenlektion verknüpft. Zeit, Fach, Lehrperson und Zimmer folgen dem Stundenplan.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="detail-actions"><button className="primary" onClick={() => setEditor({ kind: selectedDetail.kind, date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, existing: selectedDetail })}><Icon name="edit" size={17} />{selectedDetail.kind === 'lesson' ? 'Wochenlektion bearbeiten' : 'Bearbeiten'}</button>
        <button onClick={() => setEditor({ kind: selectedDetail.kind, date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, copy: selectedDetail })}><Icon name="plus" size={17} />Als neuen Eintrag übernehmen</button>
        {selectedDetail.kind === 'lesson' && !selectedDetail.cancelled && <button onClick={() => setEditor({ kind: 'exam', date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, lessonId: selectedDetail.id })}>Prüfung eintragen</button>}
        {(selectedDetail.kind === 'lesson' || selectedDetail.lessonId) && <button onClick={() => {
          const lessonId = selectedDetail.lessonId || selectedDetail.id;
          const cancellations = selectedDetail.cancelled ? data.cancellations.filter(c => c.lessonId !== lessonId || c.date !== selectedDetail.date) : [...data.cancellations, { lessonId, date: selectedDetail.date }];
          persist({ ...data, cancellations });
        }}>{selectedDetail.cancelled ? 'Ausfall zurücknehmen' : 'An diesem Tag ausgefallen'}</button>}
      </div>
    </Modal>}
    {classOpen && <ClassPreview data={data} save={persist} storageError={error} close={() => setClassOpen(false)} />}
  </div>;
}
