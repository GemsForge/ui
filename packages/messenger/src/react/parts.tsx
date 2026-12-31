'use client';
// Small parts the messenger's screens share.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button, IconButton as SharedIconButton, type IconButtonProps } from '@gemsforge/ui';
import type { MessengerWords } from './words.js';

/** Runs before anything in the email: only its own styles and pictures load, and a link does nothing. */
const LOCK = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https:; style-src \'unsafe-inline\'"><base target="_blank">';

/** Mail apps give an email without a look some space and a readable font. So does the screen; the email itself stays as it is. */
const ROOM = '<style>html{padding:20px;font:16px/1.6 Arial,Helvetica,sans-serif;color:#222}</style>';

/** `bare` is the server's word that nothing is around the email's words. */
export const locked = (html: string, bare = false): string => {
  const first = LOCK + (bare ? ROOM : '');
  return html.includes('<head>') ? html.replace('<head>', `<head>${first}`) : first + html;
};

/**
 * An email as the person gets it. The server has already cleaned it; the frame is the second lock. An empty `sandbox` means
 * no scripts, no forms, no pop-ups and no access to the site around it.
 */
export function EmailFrame({ html, title, bare, busy = false }: { html: string; title: string; bare: boolean; busy?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [focused, setFocused] = useState(false);
  // While the focus is inside a frame, this page has none: the browser says so with `blur`, and CSS can't tell.
  useEffect(() => {
    const look = () => setFocused(document.activeElement === frame.current);
    const back = () => setFocused(false);
    window.addEventListener('blur', look);
    window.addEventListener('focus', back);
    document.addEventListener('focusin', back);
    return () => {
      window.removeEventListener('blur', look);
      window.removeEventListener('focus', back);
      document.removeEventListener('focusin', back);
    };
  }, []);
  return <iframe ref={frame} className="msgr-email" data-focused={focused || undefined} title={title} sandbox="" referrerPolicy="no-referrer" tabIndex={0} aria-busy={busy} srcDoc={locked(html, bare)} />;
}

const ICONS = {
  attach: 'M15.5 9.2l-5.9 5.9a3.4 3.4 0 0 1-4.8-4.8l6.3-6.3a2.3 2.3 0 0 1 3.2 3.2l-6.2 6.2a1.1 1.1 0 0 1-1.6-1.6l5.4-5.4',
  back: 'M12 4l-6 6 6 6',
  close: 'M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4M6.8 10.2l2.3 2.3 4.2-4.7',
  clear: 'M5 5l10 10M15 5L5 15',
  copy: 'M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7',
  keys: 'M2.5 5h15v10h-15zM5 8.2h1.4M8.2 8.2h1.4M11.4 8.2h1.4M14 8.2h1M6 11.8h8',
  labels: 'M3 3h6.6l7.4 7.4-6.6 6.6L3 9.6zM6 6.5h1.4',
  restore: 'M7.5 4L4 7.5 7.5 11M4 7.5h7.5a4.25 4.25 0 0 1 0 8.5H7',
  trash: 'M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.4 8.5v5M11.6 8.5v5',
  remove: 'M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.2 9l3.6 4M11.8 9l-3.6 4',
};
export type IconName = keyof typeof ICONS;

const DOWN = 'M10 3v9.5M6 8.8l4 4 4-4M4 16.5h12';
const PAGE = 'M5 2.5h6.5L15.5 6.5V17.5H5zM11 2.5V7h4.5';
/** A picture beside a file's name: `down` for one that can be downloaded. */
export const FileIcon = ({ down = false }: { down?: boolean }) => (
  <svg className="msgr-pic" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={down ? DOWN : PAGE} /></svg>
);

const VIEW_ICONS = {
  '': 'M3 11.5l2.2-7h9.6l2.2 7v4.5H3zM3 11.5h4l1 2h4l1-2h4',
  new: 'M3 5h14v10.5H3zM3 5.5l7 5.5 7-5.5',
  'needs-reply': 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M10 6v4.3l2.8 1.7',
  replied: 'M7.5 4.5L3.5 8.5l4 4M3.5 8.5h7.5a5.5 5.5 0 0 1 5.5 5.5v1.5',
  closed: ICONS.close,
  spam: 'M7 3h6l4 4v6l-4 4H7l-4-4V7zM10 6.5v4M10 13.4v.1',
  trash: ICONS.trash,
  templates: 'M5 3h7l3.5 3.5V17H5zM8 9h4.5M8 12.5h4.5',
};
/** The picture of a status or a list. Always with its name, which `phoneIcons` hides from view on a phone. */
export const ViewIcon = ({ of, size = 18 }: { of: keyof typeof VIEW_ICONS; size?: number }) => (
  <svg className="msgr-pic" viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={size < 16 ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={VIEW_ICONS[of]} /></svg>
);

const LOCKED = 'M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9';
/** The picture on a tab above the reply box. Always with its name, as for `ViewIcon`. */
export const TabIcon = ({ of }: { of: 'reply' | 'note' | 'template' }) => (
  <svg className="msgr-pic" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={of === 'note' ? LOCKED : VIEW_ICONS[of === 'reply' ? 'new' : 'templates']} /></svg>
);

/** On the button that emails a reply, with tabs. */
export const SendIcon = () => (
  <svg className="msgr-pic" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3L3 8.5l5.5 3L11.5 17zM17 3l-8.5 8.5" /></svg>
);

/** The shared icon button, with the messenger's own icons. */
export function IconButton({ icon, quiet = false, buttonRef, ...props }: { icon: IconName; /** Without a border, for a button that repeats. */ quiet?: boolean; buttonRef?: RefObject<HTMLButtonElement | null> } & Pick<IconButtonProps, 'label' | 'tone' | 'disabled' | 'loading' | 'onPress' | 'aria-expanded' | 'aria-controls'>) {
  const drawing = <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={ICONS[icon]} /></svg>;
  return <SharedIconButton {...props} ref={buttonRef} icon={drawing} variant={quiet ? 'quiet' : 'outline'} tone={props.tone ?? (quiet ? 'primary' : 'neutral')} />;
}

export interface ConfirmProps {
  /** The first button, for example "Delete". */
  label: string;
  /** Shows the first button as an icon. */
  icon?: IconName;
  question: string;
  /** The button that does it. */
  action: string;
  busy?: boolean;
  /** Asked when it is pressed. False does it at once, because nothing would be lost. Always asks when left out. */
  needed?: () => boolean;
  words: MessengerWords;
  onConfirm: () => void;
}

/** A button that asks once more, in place, before something that can't be undone. */
export function Confirm({ label, icon, question, action, busy = false, needed, words, onConfirm }: ConfirmProps) {
  const [asking, setAsking] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // The safe choice gets the focus, and closing gives it back.
  useEffect(() => {
    if (asking) cancel.current?.focus();
    else if (asked.current) opener.current?.focus();
    asked.current = asking;
  }, [asking]);
  if (!asking && icon) return <IconButton buttonRef={opener} icon={icon} label={label} tone="danger" loading={busy} onPress={() => setAsking(true)} />;
  if (!asking) return <Button ref={opener} variant="outline" tone={needed ? 'neutral' : 'danger'} loading={busy} onPress={() => (!needed || needed() ? setAsking(true) : onConfirm())}>{label}</Button>;
  return (
    <div className="msgr-confirm" role="group" aria-label={question} onKeyDown={(event) => { if (event.key === 'Escape') setAsking(false); }}>
      <strong>{question}</strong>
      <Button ref={cancel} variant="outline" tone="neutral" onPress={() => setAsking(false)}>{words.cancel}</Button>
      <Button tone="danger" loading={busy} onPress={onConfirm}>{action}</Button>
    </div>
  );
}

/** Opens a saved draft in the owner's mailbox. */
export const DraftLink = ({ url, words }: { url: string; words: MessengerWords }) => <a href={url} target="_blank" rel="noopener noreferrer">{words.openDraft}</a>;

export const Loading = ({ words }: { words: MessengerWords }) => <p className="msgr-state" role="status"><span className="gf-spinner" aria-hidden="true" /> {words.loading}</p>;

/** Something didn't load, with a way to try again. */
export function Failed({ title, problem, busy = false, words, onRetry }: { title: string; problem: string; busy?: boolean; words: MessengerWords; onRetry: () => void }) {
  return (
    <div className="msgr-state">
      <div className="gf-alert gf-alert--danger" role="alert">
        <strong>{title}</strong>
        <span>{problem}</span>
      </div>
      <Button variant="outline" loading={busy} onPress={onRetry}>{words.retry}</Button>
    </div>
  );
}

/** The top of the right pane: the way back, a title and what can be done. */
export function Head({ back, title, heading, children, actions }: { back: ReactNode; title: string; heading?: RefObject<HTMLHeadingElement | null>; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="msgr-head">
      <div className="msgr-back">{back}</div>
      <div className="msgr-who">
        <h2 className="msgr-title" ref={heading} tabIndex={-1}>{title}</h2>
        {children}
      </div>
      {actions && <div className="msgr-actions">{actions}</div>}
    </header>
  );
}
