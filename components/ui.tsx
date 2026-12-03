'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
export type IconName = 'menu' | 'home' | 'calendar' | 'schedule' | 'settings' | 'plus' | 'left' | 'right' | 'close' | 'clock' | 'pin' | 'user' | 'class' | 'edit' | 'trash' | 'check' | 'download' | 'grades';
const paths: Record<IconName, string> = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  grades: 'M4 3v18h17M8 16l4-5 4 2 5-7',
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 2v4m10-4v4M3 10h18',
  schedule: 'M4 4h16v16H4zM4 9h16M9 4v16M14 9v11M4 14h16',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  plus: 'M12 5v14M5 12h14', left: 'm14 5-7 7 7 7', right: 'm10 5 7 7-7 7',
  close: 'm6 6 12 12M6 18 18 6', clock: 'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2',
  class: 'M4 21V6l8-3 8 3v15M2 21h20M9 21v-6h6v6M8 8h1m6 0h1M8 11h1m6 0h1',
  edit: 'm15 4 5 5M4 20l1-6L17 2l5 5L10 19z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  check: 'm5 12 4 4 10-10', download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
};
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const cancel = (event: Event) => { event.preventDefault(); closeRef.current(); };
    dialog?.addEventListener('cancel', cancel);
    return () => { dialog?.removeEventListener('cancel', cancel); dialog?.close(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-inner">
      <header className="dialog-head"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" aria-label="Schliessen" onClick={close}><Icon name="close" /></button></header>
      {children}
    </div>
  </dialog>;
}
