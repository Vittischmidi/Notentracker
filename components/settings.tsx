'use client';
import { useState, type ChangeEvent } from 'react';
import { exportData, palette, validateData, type PlannerData } from '../lib/planner';
import { Icon, Modal } from './ui';
export type Theme = 'light' | 'dark' | 'system';
export function Settings({ data, save, theme, setTheme, storageError }: {
  data: PlannerData; save: (next: PlannerData, restore?: boolean) => boolean; theme: Theme; setTheme: (value: Theme) => void; storageError: string;
}) {
  const [category, setCategory] = useState<{ id: string; name: string; color: string } | null>(null);
  const [imported, setImported] = useState<PlannerData | null>(null);
  const [message, setMessage] = useState('');
  async function readBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('Die Sicherung darf höchstens 5 MB gross sein.');
      setImported(validateData(JSON.parse(await file.text()))); setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Die Datei konnte nicht gelesen werden.'); }
  }
  return <section className="settings-grid">
    <article className="card"><div className="section-title"><h2>Deine Oberfläche</h2><Icon name="settings" /></div><p className="hint">Wähle, wie sich dein Planer anfühlt.</p>
      <div className="theme-options">{(['light', 'dark', 'system'] as const).map((value, i) => <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}><span className={'theme-sample ' + value} /><span>{['Hell', 'Dunkel', 'Wie Gerät'][i]}</span></button>)}</div>
    </article>
    <article className="card"><div className="section-title"><h2>Fächer & Farben</h2><button className="icon-button" aria-label="Kategorie hinzufügen" onClick={() => setCategory({ id: crypto.randomUUID(), name: '', color: palette[data.categories.length % palette.length] })}><Icon name="plus" /></button></div>
      <p className="hint">Farben gelten im Stundenplan und im Kalender.</p>
      <div className="category-list">{data.categories.map(c => <button key={c.id} onClick={() => setCategory(c)}><i style={{ background: c.color }} /><span>{c.name}</span><Icon name="edit" size={16} /></button>)}</div>
    </article>
    <article className="card"><h2>Deine Daten</h2><p className="hint">Dein Plan wird in diesem Browser gespeichert. Eine Sicherung schützt dich vor Datenverlust beim Löschen der Browserdaten und lässt sich auf einem anderen Gerät importieren.</p>
      <div className="button-row"><button onClick={() => exportData(data)}><Icon name="download" size={16} />Sicherung exportieren</button><label className="file-button">Sicherung importieren<input type="file" accept=".json,application/json" onChange={readBackup} /></label></div>
      {message && <p role="alert" className="error">{message}</p>}
    </article>
    <article className="card account-preview"><div className="section-title"><h2>Konto & Synchronisation</h2><span className="small-tag">Vorschau</span></div><p className="hint">Später kannst du deinen Plan auf mehreren Geräten nutzen und ihn mit deiner Klasse verbinden.</p><div className="preview-row"><span className="avatar"><Icon name="user" /></span><div><strong>Dein persönliches Konto</strong><small>Noch nicht eingerichtet</small></div></div></article>
    {category && <Modal title="Fach oder Kategorie" close={() => setCategory(null)}><form className="entry-form" onSubmit={e => {
      e.preventDefault();
      const exists = data.categories.some(c => c.id === category.id);
      const next = exists ? data.categories.map(c => c.id === category.id ? { ...category, name: category.name.trim() } : c) : [...data.categories, { ...category, name: category.name.trim() }];
      if (save({ ...data, categories: next })) setCategory(null);
    }}><label>Name<input required autoFocus maxLength={60} value={category.name} onChange={e => setCategory({ ...category, name: e.target.value })} /></label>
      <label>Farbe<input type="color" value={category.color} onChange={e => setCategory({ ...category, color: e.target.value })} /></label>
      <div className="color-options">{palette.map(color => <button type="button" key={color} style={{ background: color }} aria-label={'Farbe ' + color} aria-pressed={category.color === color} onClick={() => setCategory({ ...category, color })}>{category.color === color && <Icon name="check" />}</button>)}</div>
      {storageError && <p className="error" role="alert">{storageError}</p>}
      <footer className="form-actions"><button type="button" onClick={() => setCategory(null)}>Abbrechen</button><button className="primary">Speichern</button></footer>
    </form></Modal>}
    {imported && <Modal title="Sicherung wiederherstellen" close={() => setImported(null)}><p>Die Sicherung enthält {imported.lessons.length} Lektionen und {imported.appointments.length} Termine. Beim Import wird dein aktueller Plan vollständig ersetzt.</p><div className="button-row"><button onClick={() => exportData(data)}>Aktuellen Plan sichern</button><button className="primary" onClick={() => { if (save(imported, true)) { setImported(null); setMessage('Sicherung wiederhergestellt.'); } }}>Ersetzen und importieren</button></div></Modal>}
  </section>;
}
export function ClassPreview({ data, save, close, storageError }: { data: PlannerData; save: (data: PlannerData) => boolean; close: () => void; storageError: string }) {
  const [mode, setMode] = useState<'overview' | 'create' | 'join'>('overview');
  const [name, setName] = useState(data.className);
  return <Modal title="Meine Klasse" close={close}>
    <div className="class-preview-banner"><Icon name="class" size={28} /><h3>Gemeinsam durch die Woche</h3><p>Hier kannst du später eine Klasse erstellen, wechseln oder per Einladung beitreten.</p><span className="small-tag">Vorschau · keine Verbindung zu anderen Personen</span></div>
    <form className="entry-form" onSubmit={e => { e.preventDefault(); if (save({ ...data, className: name.trim() })) close(); }}>
      <label>Klassenname auf diesem Gerät<input maxLength={60} value={name} placeholder="z. B. Sek 2a" onChange={e => setName(e.target.value)} /></label>
      <div className="button-row"><button type="button" onClick={() => setMode('create')}>Klasse erstellen</button><button type="button" onClick={() => setMode('join')}>Klasse wechseln / beitreten</button></div>
      {mode === 'create' && <p className="hint">Später erhält deine Klasse einen gemeinsamen Wochenplan und einen Einladungslink. Aktuell kannst du oben den lokalen Klassennamen festlegen.</p>}
      {mode === 'join' && <p className="hint">Später kannst du hier einen Klassencode eingeben und zwischen deinen Klassen wechseln.</p>}
      <button disabled type="button">Einladung teilen · später verfügbar</button>
      {storageError && <p className="error" role="alert">{storageError}</p>}
      <button className="primary">Klassenname speichern</button>
    </form>
  </Modal>;
}
