'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Field, TextField } from '@gemsforge/ui';
import { cleanFileName } from '../files.js';
import { LIMITS } from '../rules.js';
import type { ReplyPreview, ReplyRequest, StoredTemplate } from '../types.js';
import type { MessengerClient } from './client.js';
import type { Outcome } from './ConversationView.js';
import { FileList } from './Files.js';
import { EmailFrame } from './parts.js';
import { detailName, fill, type MessengerWords } from './words.js';

/** An email being checked before it is sent: a template, a quick reply, or what is typed in the reply box. */
export interface Checking {
  source: 'template' | 'quickReply' | 'typed';
  /** The template or quick reply; empty until one is chosen. */
  id: string;
  title: string;
}

export interface SavedReplyProps {
  /** Asks the site for the exact email. Must stay the same function, or the email is asked for again. */
  preview: (reply: ReplyRequest) => Promise<ReplyPreview>;
  /** Shown above the email. */
  hint?: string;
  /** What goes with it. */
  files?: readonly File[];
  locale?: string | undefined;
  checking: Checking;
  /** The words in the reply box. */
  typed: Pick<ReplyRequest, 'text' | 'subject'>;
  client: MessengerClient;
  words: MessengerWords;
  reason: (error: unknown) => string;
  /** Offers to save it in the owner's mailbox instead. */
  canDraft: boolean;
  /** Sends it, or saves it as a draft; resolves to what went wrong, or "". */
  onSend: (reply: ReplyRequest, source: Checking['source'], as: Outcome) => Promise<string>;
  /** Puts the words in the reply box instead. Left out while the box already holds something. */
  onEdit?: ((text: string, subject: string) => void) | undefined;
  onClose: () => void;
  /** True in a tab that already names it: the title is only for screen readers, and the focus stays on the tab. */
  inTab?: boolean;
}

const TYPING_DELAY = 400;

/** Pick a template, fill in what is missing, see the exact email, then send it. */
export function SavedReply({ preview, hint, files = [], locale, checking, typed, client, words, reason, canDraft, onSend, onEdit, onClose, inTab = false }: SavedReplyProps) {
  const { source } = checking;
  const [id, setId] = useState(checking.id);
  const [templates, setTemplates] = useState<StoredTemplate[] | null>(null);
  const [details, setDetails] = useState<Readonly<Record<string, string>>>({});
  const [shown, setShown] = useState<{ email: ReplyPreview; for: string } | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState<Outcome | false>(false);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (!inTab) heading.current?.focus(); }, []);

  useEffect(() => {
    if (source !== 'template' || templates) return;
    let current = true;
    client.templates().then(
      (list) => {
        if (!current) return;
        const on = list.templates.filter((row) => row.status === 'on');
        setTemplates(on);
        setId((now) => now || (on.length === 1 ? on[0]!.id : ''));
      },
      (error: unknown) => { if (current) setProblem(reason(error)); },
    );
    return () => { current = false; };
  }, [client, source, attempt]);

  const request: ReplyRequest | null = source === 'typed' ? typed : id ? { [source]: id, details } : null;
  const wanted = JSON.stringify(request);
  const first = useRef(true);
  useEffect(() => {
    if (!request) return;
    let current = true;
    const timer = setTimeout(() => {
      first.current = false;
      preview(request).then(
        (email) => { if (current) setShown({ email, for: wanted }); },
        (error: unknown) => { if (current) setProblem(reason(error)); },
      );
    }, first.current || !Object.keys(details).length ? 0 : TYPING_DELAY);
    return () => { current = false; clearTimeout(timer); };
    // `wanted` is `request` as text.
  }, [preview, wanted, attempt]);

  const email = shown?.email;
  /** Only the email on screen can be sent, so Send waits while it is being filled in again. */
  const ready = email && shown.for === wanted && !email.missing.length;
  /** What is filled in stays when the email couldn't be made or the templates didn't load. */
  const retry = Boolean(problem) && !ready && !busy && (request !== null || !templates);
  const send = async (as: Outcome) => {
    if (!ready || busy || !request) return;
    setBusy(as);
    setProblem('');
    const failure = await onSend({ ...request, preview: email.preview }, source, as);
    // When it worked, this has already closed.
    if (!failure) return;
    setProblem(failure);
    setBusy(false);
    setAttempt((n) => n + 1);
  };
  const change = (next: Readonly<Record<string, string>>) => { setProblem(''); setDetails(next); };

  return (
    <section className="msgr-check" aria-label={checking.title}>
      <div className="msgr-check__body">
        <h3 ref={heading} tabIndex={-1} className={inTab ? 'gf-visually-hidden' : undefined}>{checking.title}</h3>
        {source === 'template' && templates && (templates.length ? (
          <Field label={words.template} showLabel={false}>
            <select className="gf-input" value={id} disabled={busy !== false} onChange={(event) => { setId(event.currentTarget.value); setShown(null); change({}); }}>
              <option value="" disabled>{words.chooseTemplate}</option>
              {templates.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
        ) : <p>{words.noneOn}</p>)}
        {email && email.fields.length > 0 && (
          <div className="msgr-fields">
            {email.fields.map(({ name, required }) => (
              <TextField key={name} label={detailName(words, name)} required={required} readOnly={busy !== false} maxLength={LIMITS.detail} value={details[name] ?? ''} onChange={(value) => change({ ...details, [name]: value })} />
            ))}
          </div>
        )}
        {email && (
          <>
            <p className="msgr-check__subject"><strong>{email.subject}</strong><span className="gf-hint">{email.to}</span></p>
            {hint && <p className="gf-hint">{hint}</p>}
            {email.removed.length > 0 && <p className="gf-hint">{fill(words.removedCode, { name: email.removed.join(', ') })}</p>}
            {files.length > 0 && <FileList files={files.map(({ name, size }) => ({ name: cleanFileName(name), size }))} words={words} locale={locale} />}
            <EmailFrame html={email.html} bare={email.bare} title={words.preview} busy={shown.for !== wanted} />
          </>
        )}
      </div>
      <div className="msgr-box">
        {problem && <p className="gf-alert gf-alert--danger" role="alert">{problem}</p>}
        <div className="msgr-send">
          {retry && <Button variant="outline" onPress={() => { heading.current?.focus(); setProblem(''); setAttempt((n) => n + 1); }}>{words.retry}</Button>}
          <Button variant="outline" tone="neutral" disabled={busy !== false} focusableWhenDisabled onPress={onClose}>{words.cancel}</Button>
          {onEdit && source !== 'typed' && email?.format === 'text' && <Button variant="outline" tone="neutral" disabled={!ready || busy !== false} focusableWhenDisabled onPress={() => onEdit(email.text, email.subject)}>{words.editFirst}</Button>}
          {canDraft && source !== 'quickReply' && <Button variant="outline" tone="neutral" loading={busy === 'draft'} disabled={busy ? busy !== 'draft' : !ready} focusableWhenDisabled onPress={() => void send('draft')}>{words.saveDraft}</Button>}
          <Button loading={busy === 'reply'} disabled={busy ? busy !== 'reply' : !ready} focusableWhenDisabled onPress={() => void send('reply')}>{words.send}</Button>
        </div>
      </div>
    </section>
  );
}
