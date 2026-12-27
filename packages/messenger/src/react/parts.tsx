'use client';
// Small parts the messenger's screens share.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from '@gemsforge/ui';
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

export interface ConfirmProps {
  /** The first button, for example "Delete". */
  label: string;
  question: string;
  /** The button that does it. */
  action: string;
  busy?: boolean;
  words: MessengerWords;
  onConfirm: () => void;
}

/** A button that asks once more, in place, before something that can't be undone. */
export function Confirm({ label, question, action, busy = false, words, onConfirm }: ConfirmProps) {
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
  if (!asking) return <Button ref={opener} variant="outline" tone="danger" loading={busy} onPress={() => setAsking(true)}>{label}</Button>;
  return (
    <div className="msgr-confirm" role="group" aria-label={question} onKeyDown={(event) => { if (event.key === 'Escape') setAsking(false); }}>
      <strong>{question}</strong>
      <Button ref={cancel} variant="outline" tone="neutral" onPress={() => setAsking(false)}>{words.cancel}</Button>
      <Button tone="danger" loading={busy} onPress={onConfirm}>{action}</Button>
    </div>
  );
}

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
