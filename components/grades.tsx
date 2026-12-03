'use client';
import { useState } from 'react';
import { average, formatGrade, pointsGrade, requiredGrade } from '../lib/grades';
import { dateKey, type Grade, type PlannerData } from '../lib/planner';
import { Icon, Modal } from './ui';
import { categoryStyle, readableDate } from './calendar';

type Props = { data: PlannerData; save: (data: PlannerData) => boolean; storageError: string };
const number = (value: string) => value.trim() === '' ? NaN : Number(value);
export function GradeSummary({ data, open }: { data: PlannerData; open: () => void }) {
  const subjects = data.categories.map(c => ({ ...c, rows: data.grades.filter(g => g.categoryId === c.id) })).filter(c => c.rows.length);
  return <article className="card grade-summary"><div className="section-title"><h2>Deine Noten</h2><Icon name="grades" /></div>
    {!subjects.length && <div className="empty-inline"><p>Deine Entwicklung beginnt mit der ersten Note.</p></div>}
    <div className="summary-subjects">{subjects.map(subject => <button key={subject.id} onClick={open} style={categoryStyle(subject)}><span className="subject-dot" /><span>{subject.name}<small>{subject.rows.length} Noten</small></span><strong>{formatGrade(average(subject.rows), data.preferences.gradeDecimals)}</strong></button>)}</div>
    <button className="text-button" onClick={open}>Noten öffnen <Icon name="right" size={15} /></button>
  </article>;
}
export function Grades({ data, save, storageError }: Props) {
  const [tab, setTab] = useState<'grades' | 'calculator'>('grades');
  const [subject, setSubject] = useState(data.categories[0].id);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<Grade | 'new' | null>(null);
  const subjects = data.categories.map(category => {
    const rows = data.grades.filter(g => g.categoryId === category.id).sort((a, b) => a.date.localeCompare(b.date));
    return { ...category, rows, mean: average(rows) };
  });
  function openSubject(id: string, scroll = false) {
    setSubject(id); setExpanded(expanded === id && !scroll ? null : id);
    if (scroll) requestAnimationFrame(() => document.getElementById('trend-' + id)?.scrollIntoView({ behavior: data.preferences.reduceMotion ? 'instant' : 'smooth', block: 'start' }));
  }
  return <section className="grades-page">
    <div className="grades-tabs segmented"><button aria-pressed={tab === 'grades'} onClick={() => setTab('grades')}>Meine Noten</button><button aria-pressed={tab === 'calculator'} onClick={() => setTab('calculator')}>Notenrechner</button></div>
    {tab === 'calculator' ? <Calculator data={data} /> : <>
      <div className="grade-toolbar overview-toolbar"><div><h2>Alle Fächer im Blick</h2><p className="hint">Deine Fachschnitte · Ziel {formatGrade(data.preferences.targetGrade, 1)}</p></div><button className="primary" onClick={() => setEditing('new')}><Icon name="plus" size={17} />Note eintragen</button></div>
      <div className="subject-overview">{subjects.map(category => <button key={category.id} style={categoryStyle(category)} onClick={() => openSubject(category.id, true)} aria-label={category.name + ' ansehen'}><span className="subject-dot" /><strong>{category.name}</strong><b>{formatGrade(category.mean, data.preferences.gradeDecimals)}</b><small>{category.rows.length ? category.rows.length + ' Noten · gewichtet' : 'Noch keine Noten'}</small></button>)}</div>
      <div className="section-title trends-heading"><h2>Deine Verläufe</h2><span className="hint">Fach antippen für Details</span></div>
      <p className="hint chart-legend">Punkte: Einzelnoten · Linie: gewichteter Schnitt · gestrichelt: dein Ziel. Keine Zwischenrundung.</p>
      <div className="subject-trends">{subjects.map(category => <article className="card subject-trend" id={'trend-' + category.id} key={category.id} style={categoryStyle(category)}>
        <button className="subject-trend-trigger" aria-expanded={expanded === category.id} aria-controls={'grades-' + category.id} onClick={() => openSubject(category.id)} aria-label={category.name + ' Verlauf und Details'}>
          <span className="trend-title"><span className="subject-dot" /><strong>{category.name}</strong><b>{formatGrade(category.mean, data.preferences.gradeDecimals)}</b></span>
          {category.rows.length ? <GradeChart rows={category.rows} target={data.preferences.targetGrade} color={category.color} /> : <span className="empty-trend">Dein Verlauf beginnt mit der ersten Note.</span>}
          <span className="trend-footer">{category.rows.length} Noten <span>{expanded === category.id ? 'Details schliessen' : 'Details ansehen'} <Icon name="right" size={14} /></span></span>
        </button>
        <div id={'grades-' + category.id} hidden={expanded !== category.id} className="subject-grade-details">
          <div className="section-title"><h3>Prüfungsnoten</h3><button className="text-button" onClick={() => { setSubject(category.id); setEditing('new'); }}><Icon name="plus" size={15} />Note hinzufügen</button></div>
          {!category.rows.length && <p className="hint">Noch keine Noten in diesem Fach.</p>}
          <div className="grade-list">{[...category.rows].reverse().map(grade => <button key={grade.id} onClick={() => { setSubject(category.id); setEditing(grade); }}><span><strong>{grade.title}</strong><small>{readableDate(grade.date, true)} · Gewicht {grade.weight}</small>{grade.notes && <small className="grade-note">{grade.notes}</small>}</span><b>{formatGrade(grade.value, data.preferences.gradeDecimals)}</b><Icon name="edit" size={15} /></button>)}</div>
        </div>
      </article>)}</div>
    </>}
    {editing && <GradeEditor data={data} subject={subject} grade={editing === 'new' ? undefined : editing} save={next => { const ok = save(next); if (ok) { const changed = next.grades.find(g => !data.grades.includes(g)); if (changed) { setSubject(changed.categoryId); setExpanded(changed.categoryId); } } return ok; }} close={() => setEditing(null)} storageError={storageError} />}
  </section>;
}
function GradeChart({ rows, target, color }: { rows: Grade[]; target: number; color: string }) {
  const x = (i: number) => rows.length === 1 ? 190 : 32 + i / (rows.length - 1) * 316;
  const y = (value: number) => 170 - (value - 1) / 5 * 140;
  let total = 0, weight = 0;
  const history = rows.map(row => { total += row.value * row.weight; weight += row.weight; return total / weight; });
  return <svg className="grade-chart" viewBox="0 0 380 206" role="img" aria-label="Notenverlauf und gewichteter Durchschnitt in zeitlicher Reihenfolge">
    <title>Notenverlauf von {readableDate(rows[0].date)} bis {readableDate(rows[rows.length - 1].date)}</title>
    {[1, 2, 3, 4, 5, 6].map(value => <g key={value}><line x1="32" x2="350" y1={y(value)} y2={y(value)} stroke="var(--line)" /><text x="12" y={y(value) + 4}>{value}</text></g>)}
    <line x1="32" x2="350" y1={y(target)} y2={y(target)} stroke="var(--muted)" strokeDasharray="4 5" />
    <polyline points={history.map((v, i) => x(i) + ',' + y(v)).join(' ')} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
    {rows.map((row, i) => <g key={row.id}><circle cx={x(i)} cy={y(history[i])} r="3" fill={color} /><circle cx={x(i)} cy={y(row.value)} r="5" fill="var(--surface)" stroke={color} strokeWidth="2"><title>{row.title}: {row.value}, Schnitt {history[i]}</title></circle></g>)}
    <text x="32" y="195">{readableDate(rows[0].date, true)}</text><text x="350" y="195" textAnchor="end">{readableDate(rows[rows.length - 1].date, true)}</text>
  </svg>;
}
function GradeEditor({ data, subject, grade, save, close, storageError }: Props & { subject: string; grade?: Grade; close: () => void }) {
  const [categoryId, setCategory] = useState(grade?.categoryId || subject);
  const [title, setTitle] = useState(grade?.title || '');
  const [date, setDate] = useState(grade?.date || dateKey(new Date()));
  const [value, setValue] = useState(grade ? String(grade.value) : '');
  const [weight, setWeight] = useState(String(grade?.weight ?? 1));
  const [notes, setNotes] = useState(grade?.notes || '');
  const [mode, setMode] = useState('direct');
  const [points, setPoints] = useState(''), [maximum, setMaximum] = useState('');
  const [deleting, setDeleting] = useState(false), [error, setError] = useState('');
  function currentGrade() {
    if (!grade || JSON.stringify(data.grades.find(row => row.id === grade.id)) === JSON.stringify(grade)) return true;
    setError('Diese Note wurde in einem anderen Fenster geändert oder gelöscht. Deine Eingabe bleibt geöffnet.');
    return false;
  }
  const result = mode === 'direct' ? number(value) : pointsGrade(number(points), number(maximum));
  return <Modal title={grade ? 'Note bearbeiten' : 'Neue Note'} close={close}><form className="entry-form" onSubmit={e => {
    e.preventDefault();
    if (!currentGrade()) return;
    if (result === null || !Number.isFinite(result) || result < 1 || result > 6 || !Number.isFinite(number(weight)) || number(weight) <= 0 || number(weight) > 100) { setError('Bitte gib eine Note von 1 bis 6 und ein positives Gewicht bis 100 ein. Prüfe bei Punkten auch die Maximalpunktzahl.'); return; }
    const row: Grade = { id: grade?.id || crypto.randomUUID(), categoryId, title: title.trim() || 'Prüfung', date, value: result, weight: number(weight), notes: mode === 'points' ? `Punkte: ${points} / ${maximum}. Schlüssel: 1 + 5 × Punkte / Maximum.\n${notes}` : notes };
    if (save({ ...data, grades: grade ? data.grades.map(g => g.id === row.id ? row : g) : [...data.grades, row] })) close();
  }}>
    <label>Fach<select value={categoryId} onChange={e => setCategory(e.target.value)}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Prüfung / Thema<input maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="z. B. Bruchrechnen" /></label>
    <label>Datum<input required type="date" min="1900-01-01" max="2200-12-31" value={date} onChange={e => setDate(e.target.value)} /></label>
    <div className="segmented"><button type="button" aria-pressed={mode === 'direct'} onClick={() => setMode('direct')}>Note eingeben</button><button type="button" aria-pressed={mode === 'points'} onClick={() => setMode('points')}>Aus Punkten</button></div>
    {mode === 'direct' ? <label>Note<input type="number" step="any" min="1" max="6" required value={value} onChange={e => setValue(e.target.value)} /></label> : <><div className="form-pair"><label>Erreichte Punkte<input type="number" step="any" min="0" required value={points} onChange={e => setPoints(e.target.value)} /></label><label>Maximale Punkte<input type="number" step="any" min="0.001" required value={maximum} onChange={e => setMaximum(e.target.value)} /></label></div><p className="hint">Standard: 1 + 5 × Punkte / Maximum. Andere Schlüssel zuerst im Notenrechner berechnen und die Note direkt übernehmen.</p><output>Note: {formatGrade(result !== null && Number.isFinite(result) ? result : null, 4)}</output></>}
    <label>Gewichtung<input type="number" step="any" min="0.001" max="100" required value={weight} onChange={e => setWeight(e.target.value)} /></label>
    <label>Notizen<textarea rows={2} maxLength={1800} value={notes} onChange={e => setNotes(e.target.value)} /></label>
    {(error || storageError) && <p className="error" role="alert">{error || storageError}</p>}
    {deleting && <div className="warning"><p>Diese Note endgültig löschen?</p><button type="button" className="danger" onClick={() => { if (currentGrade() && save({ ...data, grades: data.grades.filter(g => g.id !== grade!.id) })) close(); }}>Endgültig löschen</button><button type="button" onClick={() => setDeleting(false)}>Behalten</button></div>}
    <footer className="form-actions">{grade && <button type="button" className="text-danger" onClick={() => setDeleting(true)}>Löschen</button>}<button type="button" onClick={close}>Abbrechen</button><button className="primary">Speichern</button></footer>
  </form></Modal>;
}

function Calculator({ data }: { data: PlannerData }) {
  const [mode, setMode] = useState('points');
  const [points, setPoints] = useState('24'), [maximum, setMaximum] = useState('30');
  const [low, setLow] = useState('1'), [high, setHigh] = useState('6'), [fullAt, setFullAt] = useState('100');
  const [subject, setSubject] = useState(data.categories[0].id);
  const [rows, setRows] = useState([{ id: 'a', value: '5', weight: '1' }, { id: 'b', value: '4', weight: '1' }]);
  const [target, setTarget] = useState(String(data.preferences.targetGrade)), [nextWeight, setNextWeight] = useState('1');
  const values = rows.map(r => ({ value: number(r.value), weight: number(r.weight) }));
  const source = data.grades.filter(g => g.categoryId === subject);
  const result = mode === 'points' ? pointsGrade(number(points), number(maximum), number(low), number(high), number(fullAt)) : mode === 'average' ? average(values) : number(target) < 1 || number(target) > 6 ? null : requiredGrade(source, number(target), number(nextWeight));
  return <div className="calculator card"><h2>Was möchtest du berechnen?</h2><div className="calculator-modes">{[['points', 'Punkte → Note'], ['average', 'Durchschnitt'], ['target', 'Zielnote']].map(([id, label]) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}</div>
    {mode === 'points' ? <div className="entry-form"><div className="form-pair"><Numeric label="Erreichte Punkte" value={points} set={setPoints} /><Numeric label="Maximale Punkte" value={maximum} set={setMaximum} /></div>
      <details><summary>Bewertungsschlüssel anpassen</summary><div className="entry-form"><p className="hint">Linearer Schlüssel, auch für andere oder umgekehrte Skalen. Für Prozentwerte: 0 bis 100. Die volle Note kann schon unter 100 % erreicht werden.</p><div className="form-pair"><Numeric label="Note bei 0 Punkten" value={low} set={setLow} /><Numeric label="Note bei voller Leistung" value={high} set={setHigh} /></div><Numeric label="Volle Leistung ab Prozent" value={fullAt} set={setFullAt} /></div></details>
      <p className="hint">Formel: {low || '?'} + ({high || '?'} − {low || '?'}) × min(1, Punkte / (Maximum × {fullAt || '?'} %)). Nichtlineare schulische Schlüssel sind nicht automatisch abgedeckt.</p></div>
    : mode === 'average' ? <div className="entry-form"><div className="form-pair"><SubjectSelect data={data} value={subject} set={setSubject} /><button onClick={() => setRows(source.map(g => ({ id: g.id, value: String(g.value), weight: String(g.weight) })))}>Fachnoten laden</button></div>
      {rows.map((row, index) => <div className="calculator-row" key={row.id}><Numeric label={'Note ' + (index + 1)} value={row.value} set={value => setRows(rows.map(r => r.id === row.id ? { ...r, value } : r))} /><Numeric label={'Gewicht ' + (index + 1)} value={row.weight} set={weight => setRows(rows.map(r => r.id === row.id ? { ...r, weight } : r))} /><button className="icon-button" aria-label={'Zeile ' + (index + 1) + ' entfernen'} onClick={() => setRows(rows.filter(r => r.id !== row.id))}><Icon name="close" size={16} /></button></div>)}
      <button onClick={() => setRows([...rows, { id: crypto.randomUUID(), value: '', weight: '1' }])}><Icon name="plus" size={16} />Note hinzufügen</button><p className="hint">Für einen einfachen Schnitt alle Gewichte auf 1 lassen. Nur Werte derselben Skala zusammenrechnen. Der Rechner verändert deine gespeicherten Noten nicht.</p></div>
    : <div className="entry-form"><SubjectSelect data={data} value={subject} set={setSubject} /><p className="hint">{source.length} gespeicherte Noten · aktueller Fachschnitt {formatGrade(average(source), 4)}</p><div className="form-pair"><Numeric label="Gewünschter Durchschnitt" value={target} set={setTarget} /><Numeric label="Gewicht der nächsten Prüfung" value={nextWeight} set={setNextWeight} /></div><p className="hint">Berechnet die benötigte nächste Note auf der Schweizer Skala 1–6. Es wird mit genau einer weiteren Prüfung gerechnet.</p></div>}
    <div className="calculator-result"><span>{mode === 'target' ? 'Benötigte nächste Note' : mode === 'average' ? 'Gewichteter Durchschnitt' : 'Berechnete Note'}</span><output aria-live="polite">{formatGrade(result, 4)}</output><small>{result === null ? 'Bitte vollständige, gültige Werte und positive Gewichte eingeben.' : mode === 'target' && result > 6 ? 'Mit nur dieser Prüfung auf der Skala 1–6 nicht erreichbar.' : mode === 'target' && result < 1 ? 'Selbst mit Note 1 bleibst du über deinem Zielschnitt.' : 'Anzeige auf 4 Dezimalstellen, Berechnung ohne Zwischenrundung.'}</small></div>
  </div>;
}
function Numeric({ label, value, set }: { label: string; value: string; set: (value: string) => void }) { return <label>{label}<input type="number" inputMode="decimal" step="any" value={value} onChange={e => set(e.target.value)} /></label>; }
function SubjectSelect({ data, value, set }: { data: PlannerData; value: string; set: (value: string) => void }) { return <label>Fach<select value={value} onChange={e => set(e.target.value)}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>; }
