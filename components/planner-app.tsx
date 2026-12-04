'use client';
import { useEffect, useRef, useState } from 'react';
import { semestersOn, initialData, dateKey, moveDate, occursOn, parseDate, remainingToday, type Occurrence, type PlannerData } from '../lib/planner';
import { useClasses } from '../lib/class-client';
import { ClassSettings } from './class-settings';
import { PlanningExceptions, OccurrenceEditor } from './planning-exceptions';
import { usePlanner } from '../lib/use-planner';
import { Agenda, CalendarView, entryHeading, examTheme, categoryStyle, readableDate } from './calendar';
import { Editor, type ExamDraft, type EditorRequest } from './editor';
import { Settings, type Theme } from './settings';
import { Icon, Modal, type IconName } from './ui';
import { Grades, GradeSummary } from './grades';
type Page = 'home' | 'calendar' | 'schedule' | 'grades' | 'settings' | 'account';
const navigation: { id: Page; name: string; icon: IconName }[] = [
  { id: 'home', name: 'Home', icon: 'home' }, { id: 'calendar', name: 'Kalender', icon: 'calendar' },
  { id: 'schedule', name: 'Stundenplan', icon: 'schedule' }, { id: 'grades', name: 'Noten', icon: 'grades' }, { id: 'settings', name: 'Einstellungen', icon: 'settings' },
];
export default function PlannerApp({ initialPage = 'home' }: { initialPage?: Page }) {
  const { data: personal, ready, error: localError, setError, save } = usePlanner();
  const cloud = useClasses();
  const [scope, setScopeState] = useState('personal');
  const [special, setSpecial] = useState<Occurrence | null>(null);
  const [editRevision, setEditRevision] = useState<number | null>(null);
  const [page, setPage] = useState<Page>(initialPage);
  const [selectedDate, setSelectedDate] = useState('');
  const [calendarMode, setCalendarMode] = useState<'day' | 'week' | 'month'>();
  const [scheduleMode, setScheduleMode] = useState<'day' | 'week'>();
  const [navigationReady, setNavigationReady] = useState(false);
  useEffect(() => {
    try {
      const state = JSON.parse(localStorage.getItem('notentracker.navigation') || '{}');
      if (/^\d{4}-\d{2}-\d{2}$/.test(state.date) && dateKey(parseDate(state.date)) === state.date) setSelectedDate(state.date);
      if (['day','week','month'].includes(state.calendar)) setCalendarMode(state.calendar);
      if (['day','week'].includes(state.schedule)) setScheduleMode(state.schedule);
    } catch {}
    setNavigationReady(true);
  }, []);
  useEffect(() => {
    if (navigationReady) try { localStorage.setItem('notentracker.navigation', JSON.stringify({ date:selectedDate,calendar:calendarMode,schedule:scheduleMode })); } catch {}
  }, [navigationReady,selectedDate,calendarMode,scheduleMode]);
  const [now, setNow] = useState<Date | null>(null);
  const [theme, setThemeState] = useState<Theme>('system');
  const [editor, setEditorState] = useState<EditorRequest | null>(null);
  const [detail, setDetail] = useState<Occurrence | null>(null);
  const [notice, setNotice] = useState('');
  const [planMenu, setPlanMenu] = useState(false);
  const activeClass = page === 'schedule' ? cloud.classes.find(c => c.id === scope) : undefined;
  const classScope = page === 'schedule' && scope !== 'personal';
  const data = classScope ? { ...(activeClass?.plan || initialData()), preferences: personal.preferences } : personal;
  const canEdit = !classScope || activeClass?.role === 'editor';
  const error = localError || cloud.error;
  const [entryMenu, setEntryMenu] = useState(false);
  const [editorScope, setEditorScope] = useState('personal');
  const editorClass = cloud.classes.find(c => c.id === editorScope);
  const editorPlan = editorScope === 'personal' ? personal : editorClass?.plan;
  const owner = cloud.session?.user.id || 'guest';
  const prefix = 'notentracker.tab.' + owner + '.';
  const [restored, setRestored] = useState('');
  const draftKey = (r: EditorRequest, target:string) => prefix + JSON.stringify([target, r.existing?.id || r.lessonId || 'new', r.date]);
  const calendarDraftKey = (r:EditorRequest) => prefix+'calendar.'+r.date;
  function setScope(value:string) {
    setScopeState(value);
    try { sessionStorage.setItem(prefix+'scope',value); } catch {}
  }
  useEffect(() => {
    if (!cloud.authReady || restored === owner) return;
    setRestored(owner);
    setEditorState(null); setDetail(null); setSpecial(null);
    try {
      if (initialPage === 'home' && sessionStorage.getItem(prefix+'schedule') === 'open') setPage('schedule');
      setScopeState(sessionStorage.getItem(prefix+'scope') || 'personal');
      const active = JSON.parse(sessionStorage.getItem(prefix+'active') || 'null');
      if (active?.request.kind === 'exam') {
        const draft = JSON.parse(sessionStorage.getItem(draftKey(active.request,active.target)) || 'null');
        if (draft?.plan === active.target) {
          setPage(active.page); setEditorScope(active.target); setEditRevision(active.revision);
          setEditorState({...active.request,draft});
        }
      }
    } catch {}
  }, [cloud.authReady, owner]);
  useEffect(() => {
    if (cloud.classesReady && scope !== 'personal' && !cloud.classes.some(c => c.id === scope)) {
      setScope('personal');
      setNotice('Die frühere Klasse ist nicht mehr verfügbar. Dein eigener Plan ist geöffnet.');
    }
  }, [scope,cloud.classesReady,cloud.classes]);
  useEffect(() => {
    if (restored !== owner) return;
    try {
      if (page === 'schedule') sessionStorage.setItem(prefix+'schedule','open');
      else sessionStorage.removeItem(prefix+'schedule');
    } catch {}
  }, [restored, owner, page, prefix]);
  function remember(draft:ExamDraft) {
    if (!editor || restored !== owner) return;
    try {
      const {draft: omitted,...request} = editor;
      sessionStorage.setItem(draftKey(request,editorScope),JSON.stringify(draft));
      if (page === 'calendar' && !request.existing) sessionStorage.setItem(calendarDraftKey(request),editorScope);
      sessionStorage.setItem(prefix+'active',JSON.stringify({request,target:editorScope,page,revision:editRevision}));
    } catch { setError('Der Entwurf kann in diesem Tab nicht für das Neuladen gesichert werden.'); }
  }
  function finishDraft(discard:boolean) {
    try {
      sessionStorage.removeItem(prefix+'active');
      if (discard && editor) {
        sessionStorage.removeItem(draftKey(editor,editorScope));
        if (page === 'calendar' && !editor.existing) sessionStorage.removeItem(calendarDraftKey(editor));
      }
    } catch {}
    setEditorState(null);
  }
  function setEditor(request: EditorRequest | null, target = classScope ? scope : 'personal') {
    let cached: ExamDraft | undefined;
    try {
      if (request?.kind === 'exam' && !request.draft) {
        const savedPlan = page === 'calendar' && !request.existing ? sessionStorage.getItem(calendarDraftKey(request)) : null;
        cached = JSON.parse(sessionStorage.getItem(draftKey(request,savedPlan || target)) || 'null');
      }
    } catch {}
    const destination = cached?.plan ?? target;
    if (!request) finishDraft(false);
    setEditorScope(destination);
    setEditRevision(cloud.classes.find(c => c.id === destination)?.revision ?? null);
    setEditorState(request && cached ? {...request,draft:cached} : request);
  }
  async function saveEditor(next: PlannerData) {
    if (editorScope === 'personal') return persist(next);
    if (!editorClass || editRevision === null) return false;
    const saved = await cloud.saveClass({ ...editorClass, revision: editRevision }, next);
    if (!saved) {
      const latest = await cloud.refresh();
      const updated = latest?.find(c => c.id === editorScope);
      if (updated) setEditRevision(updated.revision);
    }
    return saved;
  }
  async function persistPlan(next: PlannerData) {
    if (!activeClass) {
      if (page === 'schedule' && scope !== 'personal') { setError('Die ausgewählte Klasse ist nicht mehr verfügbar. Bitte melde dich an oder wähle ausdrücklich deinen eigenen Plan.'); return false; }
      return persist(next);
    }
    const success = await cloud.saveClass(editor || special ? { ...activeClass, revision: editRevision ?? activeClass.revision } : activeClass, next);
    if (success) setNotice('In der Klasse gespeichert');
    return success;
  }
  const calendarData: PlannerData = { ...personal, categories: [...personal.categories], appointments: [...personal.appointments] };
  if (personal.importClassExams) for (const c of cloud.classes) {
    const prefix = 'class:' + c.id + ':';
    calendarData.categories.push(...c.plan.categories.map(cat => ({ ...cat, id: prefix + cat.id })));
    for (const date of new Set(c.plan.appointments.map(a => a.date))) {
      for (const e of occursOn(c.plan, date).filter(e => e.kind === 'exam' && !e.cancelled)) {
        calendarData.appointments.push({ ...e, kind: 'exam', id: prefix + e.id, categoryId: prefix + e.categoryId, lessonId: undefined });
      }
    }
  }
  function openEntry(entry: Occurrence) {
    if (entry.id.startsWith('class:')) {
      const [, cid, id] = entry.id.split(':');
      const c = cloud.classes.find(c => c.id === cid);
      const source = c && occursOn(c.plan, entry.date).find(e => e.id === id);
      if (source) { setScope(cid); setPage('schedule'); setDetail(source); }
    } else setDetail(entry);
  }

  useEffect(() => {
    if (/access_token=|error=/.test(window.location.hash) || new URLSearchParams(window.location.search).has('error')) { window.location.replace('/konto/bestaetigen' + window.location.search + window.location.hash); return; }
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
    if (page === 'calendar' || page === 'schedule') setSelectedDate(date);
    setEditor({ kind, date, weekday: (parseDate(date).getDay() + 6) % 7 + 1 });
  }
  function changePage(next: Page) {
    setPage(next); setPlanMenu(false); setDetail(null);
    document.querySelector('.main-scroll')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }
  if (!ready || !now || !cloud.authReady || restored !== owner) return <div className="boot"><span className="brand-mark">N</span><p>Dein Plan wird geladen …</p></div>;
  const today = dateKey(now);
  const selectedSemesters = semestersOn(data.semesters,selectedDate || today);
  const time = now.toTimeString().slice(0, 5);
  const remaining = remainingToday(calendarData, now);
  const upcomingDates = new Set([...Array.from({ length: 8 }, (_, i) => moveDate(today, i)), ...calendarData.appointments.filter(a => a.date >= today).map(a => a.date)]);
  const upcoming = [...upcomingDates].flatMap(date => occursOn(calendarData, date)).filter(e => !e.cancelled && (e.date > today || e.end > time)).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const nextEntry = upcoming[0];
  const selectedDetail = detail ? occursOn(data, detail.date).find(e => e.key === detail.key) : undefined;
  return <div className="app-shell" data-reduce-motion={data.preferences.reduceMotion}>
    <aside className="sidebar"><div className="brand"><span className="brand-mark">N</span><span>Notentracker</span></div><p className="workspace-label">DEIN SCHULALLTAG</p><nav aria-label="Hauptnavigation">{navigation.map(item => <button key={item.id} aria-label={item.name} title={item.name} aria-current={page === item.id ? 'page' : undefined} onClick={() => changePage(item.id)}><Icon name={item.icon} /><span>{item.name}</span></button>)}</nav><button className="sidebar-bottom" aria-label="Konto" aria-current={page === 'account' ? 'page' : undefined} onClick={() => changePage('account')}><span className="avatar"><Icon name="user" size={17} /></span><div><strong>{cloud.session?.user.user_metadata?.display_name || 'Konto'}</strong><small>{cloud.session ? 'Angemeldet' : 'Anmelden / Registrieren'}</small></div></button></aside>
    <div className="main-shell"><header className="app-topbar"><div className="mobile-brand"><span className="brand-mark">N</span><b>Notentracker</b></div><div className="desktop-breadcrumb">Mein Planer <span>/</span> {(page === 'account' ? 'Mein Konto' : navigation.find(n => n.id === page)?.name)}</div><span className="storage-indicator"><i />{error ? 'Speicherhinweis' : activeClass ? activeClass.name : 'Lokaler Plan'}</span><button className="icon-button mobile-account" aria-label="Konto" onClick={() => changePage('account')}><Icon name="user" /><span>{cloud.session ? 'Konto' : 'Gast · Anmelden'}</span></button></header>
      <main className={'main-scroll page-' + page}>
        {error && <div className="error global-error" role="alert">{error}<button className="icon-button" onClick={() => setError('')} aria-label="Meldung schliessen"><Icon name="close" size={16} /></button></div>}
        <div className="page-heading"><div><p className="eyebrow">{page === 'home' ? now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }) : page === 'schedule' ? 'Montag bis Freitag' : 'Dein persönlicher Plan'}</p><h1>{page === 'home' ? 'Dein Tag. Dein Überblick.' : (page === 'account' ? 'Mein Konto' : navigation.find(n => n.id === page)?.name)}</h1></div>{page !== 'settings' && page !== 'grades' && page !== 'account' && (page !== 'schedule' || canEdit) && <button className="primary top-add" aria-label={page === 'calendar' ? 'Eintrag hinzufügen' : page === 'schedule' ? 'Lektion hinzufügen' : 'Prüfung hinzufügen'} onClick={() => page === 'calendar' ? setEntryMenu(true) : add(page === 'home' ? today : selectedDate || today, page === 'schedule' ? 'lesson' : 'exam')}><Icon name="plus" size={18} /><span>{page === 'calendar' ? 'Eintrag' : page === 'schedule' ? 'Lektion' : 'Prüfung'}</span></button>}</div>
        <div key={page} className="page-content">
          {page === 'home' && <>
            <div className="home-grid">
              <article className="hero-card clock-card"><div className="hero-orbit" /><p className="eyebrow">{now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><time className="dashboard-clock">{time}</time>
                {nextEntry ? <button className="up-next" onClick={() => openEntry(nextEntry)}><span><small>{nextEntry.date === today && nextEntry.start <= time ? 'Jetzt' : 'Als Nächstes'} · {readableDate(nextEntry.date, true)} · {nextEntry.start}</small><strong>{entryHeading(nextEntry, calendarData)}</strong>{nextEntry.kind === 'exam' && <small>Prüfung</small>}{examTheme(nextEntry, calendarData) && <small>{examTheme(nextEntry, calendarData)}</small>}<small>{[nextEntry.room, nextEntry.teacher].filter(Boolean).join(' · ') || 'Details ansehen'}</small></span><Icon name="right" size={18} /></button> : <p>Freier Kopf. Dein nächster Eintrag erscheint hier.</p>}
              </article>
              {data.preferences.showStats && <div className="stats-grid"><article className="stat-card sage"><Icon name="schedule" /><strong>{remaining.filter(e => e.kind === 'lesson').length}</strong><span>Lektionen noch heute</span></article><article className="stat-card lilac"><Icon name="calendar" /><strong>{upcoming.filter(a => a.date <= moveDate(today, 6) && a.kind === 'exam').length}</strong><span>Prüfungen in 7 Tagen</span></article></div>}
              <article className="card today-card"><div className="section-title"><h2>Ab jetzt anstehend</h2><span className="time-label"><Icon name="clock" size={14} />{time}</span></div><p className="hint upcoming-hint">Laufend und als Nächstes · heute</p><Agenda entries={remaining} data={calendarData} open={openEntry} empty="Für heute steht nichts mehr an. Deinen nächsten Eintrag siehst du oben." /><button className="text-button" onClick={() => changePage('calendar')}>Kalender öffnen <Icon name="right" size={15} /></button></article>
              {data.preferences.showGrades && <GradeSummary data={data} open={() => changePage('grades')} />}
            </div>
          </>}
          {page === 'schedule' && <div className="schedule-controls"><select aria-label="Plan auswählen" value={scope} onChange={e => { setScope(e.target.value); setDetail(null); }}><option value="personal">Mein eigener Plan</option>{classScope && !activeClass && <option value={scope}>{cloud.classesReady ? 'Klasse nicht verfügbar' : 'Klassenplan wird geladen …'}</option>}{cloud.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><span className="scope-role">{activeClass ? activeClass.role === 'editor' ? 'Editor' : 'Zuschauer' : classScope ? 'Klassenplan wird geladen …' : 'Privat'}</span>{activeClass?.role === 'viewer' && <small className="scope-help">Wochenlektionen sind schreibgeschützt. Prüfungen und Ausfälle kannst du ergänzen.</small>}{activeClass && <button onClick={() => add(selectedDate || today, 'exam')}>Klassenprüfung hinzufügen</button>}<button aria-label="Stundenplan verwalten" aria-haspopup="dialog" onClick={() => setPlanMenu(true)}><Icon name="menu" /><span>Verwalten</span></button></div>}
          {page === 'schedule' && data.semesters.length > 0 && <p className="hint" aria-label="Semester am gewählten Datum">
            {selectedSemesters.length ? selectedSemesters.map(s => s.title + ' (' + s.start + ' bis ' + s.end + ')').join(' · ') : 'Am gewählten Datum ist kein Semester aktiv.'}
          </p>}
          {(page === 'calendar' || (page === 'schedule' && (!classScope || activeClass))) && <CalendarView selected={selectedDate || today} setSelected={setSelectedDate} mode={page === 'schedule' ? scheduleMode : calendarMode} setView={mode => page === 'schedule' ? setScheduleMode(mode === 'day' ? 'day' : 'week') : setCalendarMode(mode)} data={page === 'calendar' ? calendarData : data} canEdit={canEdit} now={now} timetable={page === 'schedule'} open={openEntry} add={(date,kind) => { if (page === 'calendar') {setSelectedDate(date); setEntryMenu(true);} else add(date,kind); }} />}
          {page === 'account' && <ClassSettings cloud={cloud} openClass={id => { setScope(id); changePage('schedule'); }} />}
          {page === 'settings' && <Settings data={data} save={persist} theme={theme} setTheme={setTheme} storageError={error} />}
          {page === 'grades' && <Grades data={data} save={persist} storageError={error} />}
        </div>
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Mobile Navigation">{navigation.map(item => <button key={item.id} aria-label={item.name} title={item.name} aria-current={page === item.id ? 'page' : undefined} onClick={() => changePage(item.id)}><Icon name={item.icon} size={21} /><span>{item.name}</span></button>)}</nav>
    {notice && <div className="toast" role="status"><Icon name="check" size={16} />{notice}</div>}
    {planMenu && !editor && <Modal title="Stundenplan verwalten" close={() => setPlanMenu(false)}><div className="entry-form"><button onClick={() => changePage('account')}>Konto & Klassen</button>{canEdit && <PlanningExceptions key={scope} selectedDate={selectedDate || today} planLabel={activeClass?.name || 'Mein eigener Plan'} data={data} save={persistPlan} error={error} add={() => { setPlanMenu(false); setEditor({ kind: 'event', date: today, weekday: (parseDate(today).getDay() + 6) % 7 + 1, timetable: true }); }} />}<button onClick={() => changePage('settings')}>Darstellung & Sichtbarkeit</button><p className="hint">Zimmerwechsel und einzelne Ausfälle findest du direkt beim Öffnen einer Lektion.</p></div></Modal>}
    {entryMenu && <Modal title="Eintrag hinzufügen" close={() => setEntryMenu(false)}><p>{readableDate(selectedDate || today)}</p><div className="button-row">{(['exam','event'] as const).map(kind => <button key={kind} onClick={() => { setEntryMenu(false); add(selectedDate || today, kind); }}>{kind === 'exam' ? 'Prüfung' : 'Privater Termin'}</button>)}</div></Modal>}
    {editor && editorPlan && <Editor key={editorScope} request={editor} data={editorPlan} allowNewCategory={editorScope === 'personal' || editorClass?.role === 'editor'} onSave={saveEditor} storageError={error} remember={remember} close={() => finishDraft(true)} keepDraft={draft => { remember(draft); finishDraft(false); setNotice('Entwurf für diesen Einstieg behalten'); }}
      planLabel={editorClass?.name || 'Privat'} planOptions={page === 'calendar' && editor.kind === 'exam' && !editor.existing ? cloud.classes : undefined}
      planId={editorScope} changePlan={(target,draft) => { finishDraft(true); setEditor({...editor, draft, lessonId:undefined},target); }}
      showExam={entry => { setEditor(null); setScope(editorScope); setSelectedDate(entry.date); if (editorScope !== 'personal') setPage('schedule'); setDetail(entry); }} />}
    {editor && !editorPlan && !cloud.classesReady && <p role="status">Klassenplan wird geladen …</p>}
    {editor && !editorPlan && cloud.classesReady && <Modal title="Klassenplan nicht verfügbar" close={() => setEditor(null)}><p>Der Zugriff auf diesen Klassenplan hat sich geändert.</p></Modal>}
    {selectedDetail && !editor && !special && <Modal title={selectedDetail.kind === 'lesson' ? 'Lektion' : selectedDetail.kind === 'exam' ? 'Prüfung' : 'Termin'} close={() => setDetail(null)}>
      <div className="detail-banner" style={categoryStyle(data.categories.find(c => c.id === selectedDetail.categoryId))}><span className="category-name">{data.categories.find(c => c.id === selectedDetail.categoryId)?.name}</span><h3>{entryHeading(selectedDetail, data)}</h3>{examTheme(selectedDetail, data) && <p>{examTheme(selectedDetail, data)}</p>}{selectedDetail.cancelled && <span className="small-tag">Ausgefallen</span>}</div>
      <dl className="detail-list"><div><dt><Icon name="calendar" />Datum</dt><dd>{readableDate(selectedDetail.date)}</dd></div><div><dt><Icon name="clock" />Zeit</dt><dd>{selectedDetail.start}–{selectedDetail.end}</dd></div>{selectedDetail.teacher && <div><dt><Icon name="user" />Lehrperson</dt><dd>{selectedDetail.teacher}</dd></div>}{selectedDetail.room && <div><dt><Icon name="pin" />Ort</dt><dd>{selectedDetail.room}</dd></div>}</dl>
      {data.periods.filter(p => p.start <= selectedDetail.date && p.end >= selectedDetail.date).map(p => <p className="hint" key={p.id}>Unterrichtsfreie Zeit: {p.title}. Änderungen unter Ausnahmen & Schuljahr.</p>)}
      {selectedDetail.notes && <div className="notes"><h4>Notizen</h4><p>{selectedDetail.notes}</p></div>}
      {selectedDetail.lessonId && <p className="hint linked-detail">Mit einer Wochenlektion verknüpft. Zeit, Fach, Lehrperson und Zimmer folgen dem Stundenplan.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="detail-actions">{canEdit && <button className="primary" onClick={() => setEditor({ kind: selectedDetail.kind, date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, existing: selectedDetail })}><Icon name="edit" size={17} />{selectedDetail.kind === 'lesson' ? 'Wochenlektion bearbeiten' : 'Bearbeiten'}</button>}
        {canEdit && <button onClick={() => setEditor({ kind: selectedDetail.kind, date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, copy: selectedDetail })}><Icon name="plus" size={17} />Als neuen Eintrag übernehmen</button>}
        {selectedDetail.kind === 'lesson' && !selectedDetail.cancelled && <button onClick={() => setEditor({ kind: 'exam', date: selectedDetail.date, weekday: (parseDate(selectedDetail.date).getDay() + 6) % 7 + 1, lessonId: selectedDetail.id })}>Prüfung eintragen</button>}
        {canEdit && (selectedDetail.kind === 'lesson' || selectedDetail.lessonId) && <button onClick={() => { setEditRevision(activeClass?.revision ?? null); setSpecial(selectedDetail); }}>Nur diesen Tag ändern</button>}
        {(selectedDetail.kind === 'lesson' || selectedDetail.lessonId) && (canEdit || !selectedDetail.cancelled) && !data.periods.some(p => p.start <= selectedDetail.date && p.end >= selectedDetail.date) && <button onClick={() => {
          const lessonId = selectedDetail.lessonId || selectedDetail.id;
          const cancellations = selectedDetail.cancelled ? data.cancellations.filter(c => c.lessonId !== lessonId || c.date !== selectedDetail.date) : [...data.cancellations, { lessonId, date: selectedDetail.date }];
          void persistPlan({ ...data, cancellations });
        }}>{selectedDetail.cancelled ? 'Ausfall zurücknehmen' : 'An diesem Tag ausgefallen'}</button>}
      </div>
    </Modal>}
    {special && <OccurrenceEditor entry={special} data={data} save={persistPlan} error={error} close={() => setSpecial(null)} />}
  </div>;
}
