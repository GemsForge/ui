'use client';
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button, TextField } from '@gemsforge/ui';
import { LIMITS, isEmail, normalizeEmail } from '../rules.js';
import type { NewEmailRequest, ReplyRequest } from '../types.js';
import type { MessengerClient } from './client.js';
import { Confirm, Head } from './parts.js';
import { SavedReply, type Checking } from './SavedReply.js';
import { fill, type MessengerWords } from './words.js';

/** What is typed in a new email, and what happened to it. */
export interface NewEmailDraft {
  to: string;
  subject: string;
  text: string;
  busy?: boolean;
  problem?: string;
}
export const NO_EMAIL: NewEmailDraft = { to: '', subject: '', text: '' };
export const hasWords = ({ to, subject, text }: NewEmailDraft): boolean => Boolean(to.trim() || subject.trim() || text.trim());

export interface NewEmailProps {
  draft: NewEmailDraft;
  client: MessengerClient;
  /** Whether the site has templates. */
  templates: boolean;
  words: MessengerWords;
  heading: RefObject<HTMLHeadingElement | null>;
  back: ReactNode;
  reason: (error: unknown) => string;
  onDraft: (change: Partial<NewEmailDraft>) => void;
  /** Sends the email that was checked; resolves to what went wrong, or "". */
  onSend: (email: NewEmailRequest) => Promise<string>;
  /** Throws away what is typed. */
  onDiscard: () => void;
}

/** A first email to someone: who, about what and the words, then the exact email to check before it is sent. */
export function NewEmail({ draft, client, templates, words, heading, back, reason, onDraft, onSend, onDiscard }: NewEmailProps) {
  const [checking, setChecking] = useState<Checking | null>(null);
  const [joins, setJoins] = useState('');
  /** True once a check was asked for, so nothing is called wrong before that. */
  const [tried, setTried] = useState<Checking['source'] | null>(null);
  const toField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const subjectField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const textField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const { to, subject, text, busy = false, problem } = draft;
  const wrong = {
    to: isEmail(normalizeEmail(to)) ? '' : words.badAddress,
    // A template can bring its own subject.
    subject: subject.trim() || tried === 'template' ? '' : words.noSubject,
    text: text.trim() || tried === 'template' ? '' : words.noText,
  };
  const edit = (change: Partial<NewEmailDraft>) => onDraft({ ...change, problem: '' });
  const check = (next: Checking) => {
    setTried(next.source);
    const typed = next.source === 'typed';
    const first = !isEmail(normalizeEmail(to)) ? toField : typed && !subject.trim() ? subjectField : typed && !text.trim() ? textField : null;
    if (first) return first.current?.focus();
    setJoins('');
    onDraft({ problem: '' });
    setChecking(next);
  };

  // Opening it starts at the address; closing a check goes back to the words.
  const wasChecking = useRef<boolean | null>(null);
  useLayoutEffect(() => {
    if (wasChecking.current === null) toField.current?.focus();
    else if (wasChecking.current && !checking) textField.current?.focus();
    wasChecking.current = checking !== null;
  }, [checking]);

  const complete = (email: ReplyRequest): NewEmailRequest => ({ ...email, to, ...(subject.trim() && { subject }) });
  const preview = useCallback(async (email: ReplyRequest) => {
    const next = await client.previewNew(complete(email));
    setJoins(next.conversation ? fill(words.joins, { name: next.conversation.name }) : '');
    return next;
  }, [client, to, subject, words]);

  return (
    <div className="msgr-talk">
      <Head back={back} title={words.newEmail} heading={heading} />
      {checking ? (
        <SavedReply
          preview={preview}
          hint={joins}
          checking={checking}
          typed={{ text }}
          client={client}
          words={words}
          reason={reason}
          canDraft={false}
          onSend={(email) => onSend(complete(email))}
          onEdit={text.trim() ? undefined : (filled, about) => { onDraft({ text: filled, subject: about }); setTried(null); setChecking(null); }}
          onClose={() => setChecking(null)}
        />
      ) : (
        <form className="msgr-edit" noValidate onSubmit={(event) => { event.preventDefault(); if (!busy) check({ source: 'typed', id: '', title: words.preview }); }}>
          <div className="msgr-edit__body">
            <TextField ref={toField} kind="email" autoComplete="off" label={words.to} readOnly={busy} maxLength={LIMITS.email} value={to} onChange={(value) => edit({ to: value })} {...(tried && wrong.to && { error: wrong.to })} />
            <TextField ref={subjectField} label={words.subject} readOnly={busy} maxLength={LIMITS.subject} value={subject} onChange={(value) => edit({ subject: value })} {...(tried && wrong.subject && { error: wrong.subject })} />
            <TextField ref={textField} multiline rows={8} label={words.emailText} readOnly={busy} maxLength={LIMITS.reply} value={text} onChange={(value) => edit({ text: value })} {...(tried && wrong.text && { error: wrong.text })} />
          </div>
          <div className="msgr-box">
            {problem && <p className="gf-alert gf-alert--danger" role="alert">{problem}</p>}
            <div className="msgr-send">
              {templates && <div className="msgr-tools"><Button variant="ghost" className="msgr-quiet" disabled={busy} focusableWhenDisabled onPress={() => check({ source: 'template', id: '', title: words.template })}>{words.template}</Button></div>}
              {!busy && <Confirm label={words.discard} question={words.discardQuestion} action={words.discard} needed={() => hasWords(draft)} words={words} onConfirm={onDiscard} />}
              <Button type="submit" loading={busy}>{words.preview}</Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
