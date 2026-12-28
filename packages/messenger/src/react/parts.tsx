'use client';
// Small parts the messenger's screens share.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Tooltip, TooltipTrigger } from 'react-aria-components';
import { Button, type ButtonProps } from '@gemsforge/ui';
import type { MessengerWords } from './words.js';

/** Runs before anything in the email: only its own styles and pictures load, and a link does nothing. */
const LOCK = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https:; style-src \'unsafe-inline\'"><base target="_blank">';

export const locked = (html: string): string => (html.includes('<head>') ? html.replace('<head>', `<head>${LOCK}`) : LOCK + html);

/**
 * An email as the person gets it. The server has already cleaned it; the frame is the second lock. An empty `sandbox` means
 * no scripts, no forms, no pop-ups and no access to the site around it.
 */
export function EmailFrame({ html, title, busy = false }: { html: string; title: string; busy?: boolean }) {
  return <iframe className="msgr-email" title={title} sandbox="" referrerPolicy="no-referrer" tabIndex={0} aria-busy={busy} srcDoc={locked(html)} />;
}

const ICONS = {
  back: 'M12 4l-6 6 6 6',
  close: 'M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4M6.8 10.2l2.3 2.3 4.2-4.7',
  copy: 'M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7',
  restore: 'M7.5 4L4 7.5 7.5 11M4 7.5h7.5a4.25 4.25 0 0 1 0 8.5H7',
  trash: 'M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.4 8.5v5M11.6 8.5v5',
  remove: 'M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.2 9l3.6 4M11.8 9l-3.6 4',
};
export type IconName = keyof typeof ICONS;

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
/** The picture of a status or a list. Always next to its name. */
export const ViewIcon = ({ of, size = 18 }: { of: keyof typeof VIEW_ICONS; size?: number }) => (
  <svg className="msgr-pic" viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={size < 16 ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={VIEW_ICONS[of]} /></svg>
);

/** A button with an icon only. Its name is read out, and shows on hover and keyboard focus. */
export function IconButton({ icon, label, quiet = false, buttonRef, ...props }: { icon: IconName; label: string; /** Without a border, for a button that repeats. */ quiet?: boolean; buttonRef?: RefObject<HTMLButtonElement | null> } & Pick<ButtonProps, 'tone' | 'disabled' | 'loading' | 'onPress'>) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const place = useRef<HTMLSpanElement>(null);
  // The name opens inside the messenger, so it keeps the site's theme.
  useEffect(() => setRoot(place.current?.closest<HTMLElement>('.msgr') ?? null), []);
  return (
    <span className="msgr-icon" ref={place}>
      <TooltipTrigger delay={400}>
        <Button {...props} ref={buttonRef} variant={quiet ? 'ghost' : 'outline'} className={quiet ? 'msgr-quiet' : undefined} tone={props.tone ?? 'neutral'} label={label} focusableWhenDisabled startIcon={<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={ICONS[icon]} /></svg>} />
        <Tooltip className="msgr-tip" placement="bottom" offset={6} UNSTABLE_portalContainer={root ?? undefined}>{label}</Tooltip>
      </TooltipTrigger>
    </span>
  );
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
