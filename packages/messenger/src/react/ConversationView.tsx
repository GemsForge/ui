'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button, Field, TextField } from '@gemsforge/ui';
import { LIMITS, readStatusChange } from '../rules.js';
import { STATUSES, type Conversation, type ConversationDetail, type Status, type TimelineItem } from '../types.js';
import type { MessengerClient } from './client.js';
import { fullTime } from './time.js';
import { fill, firstName, type MessengerWords } from './words.js';

/** What is typed for one person, and what happened to it. */
export interface Draft {
  text: string;
  /** Null, or blank, keeps the subject that holds the email thread together. */
  subject: string | null;
  busy?: 'reply' | 'note' | undefined;
  failed?: 'reply' | 'note' | undefined;
  problem?: string;
  notice?: string;
}

export interface ConversationViewProps {
  conversation: Conversation;
  client: MessengerClient;
  version: number;
  draft: Draft;
  words: MessengerWords;
  channelNames: Readonly<Record<string, string>>;
  locale: string | undefined;
  heading: RefObject<HTMLHeadingElement | null>;
  /** Goes back to the list; hidden while the list is beside the conversation. */
  back: ReactNode;
  reason: (error: unknown) => string;
  onDraft: (change: Partial<Draft>) => void;
  onSubmit: (kind: 'reply' | 'note') => void;
  onLoaded: (conversation: Conversation) => void;
}

/** One person: who they are, everything said, the next action, and the reply box. */
export function ConversationView({ conversation, client, version, draft, words, channelNames, locale, heading, back, reason, onDraft, onSubmit, onLoaded }: ConversationViewProps) {
  const { key, name, topic, email, phone, status, nextAction } = conversation;
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [changeProblem, setChangeProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** The newest load, so an older answer that arrives late is dropped. */
  const loads = useRef(0);
  const opening = useRef<Promise<unknown> | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        // Opening a new conversation marks it as read, once. If that fails it still opens, and stays New.
        if (opening.current === undefined) opening.current = status === 'new' ? client.open(key).catch(() => null) : null;
        await opening.current;
        const load = ++loads.current;
        const next = await client.detail(key);
        if (!current || load !== loads.current) return;
        setDetail(next);
        setProblem('');
        onLoaded(next.conversation);
      } catch (error) {
        if (current) setProblem(reason(error));
      }
    })();
    return () => { current = false; };
    // Only these load it again: `status` changes because of the load itself.
  }, [client, key, version, attempt]);

  /** Saves a change to the conversation, then loads what the site now holds. */
  const change = async (save: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setChangeProblem('');
    try {
      await save();
      loads.current++;
      const next = await client.detail(key);
      setDetail(next);
      onLoaded(next.conversation);
      return true;
    } catch (error) {
      setChangeProblem(reason(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const setStatus = (next: Status) => void change(() => client.setStatus(key, next));

  const features = detail?.features;
  const statuses = STATUSES.filter((value) => value !== 'spam' || features?.spam || status === 'spam');
  return (
    <div className="msgr-talk">
      <header className="msgr-head">
        <div className="msgr-back">{back}</div>
        <div className="msgr-who">
          <h2 className="msgr-title" ref={heading} tabIndex={-1}>{topic || name}</h2>
          <p className="gf-hint">
            {[topic && name, email].filter(Boolean).join(' · ')}
            {phone && <>{(topic || email) && ' · '}<a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></>}
          </p>
        </div>
        {detail && (
          <div className="msgr-actions">
            <Field label={words.status} showLabel={false}>
              <select className="gf-input" value={status} aria-disabled={busy || undefined} onChange={(event) => { if (!busy) setStatus(event.currentTarget.value as Status); }}>
                {statuses.map((value) => <option key={value} value={value}>{words.statuses[value]}</option>)}
              </select>
            </Field>
            {status !== 'closed' && <Button variant="outline" tone="neutral" disabled={busy} focusableWhenDisabled onPress={() => setStatus('closed')}>{words.close}</Button>}
          </div>
        )}
      </header>
      {changeProblem && <p className="gf-alert gf-alert--danger msgr-note-bar" role="alert">{changeProblem}</p>}
      {problem ? (
        <div className="msgr-state">
          <div className="gf-alert gf-alert--danger" role="alert">
            <strong>{words.openFailed}</strong>
            <span>{problem}</span>
          </div>
          <Button variant="outline" onPress={() => { setProblem(''); setAttempt((n) => n + 1); }}>{words.retry}</Button>
        </div>
      ) : !detail ? (
        <p className="msgr-state" role="status"><span className="gf-spinner" aria-hidden="true" /> {words.loading}</p>
      ) : (
        <>
          {detail.features.nextActions && <NextAction value={nextAction} busy={busy} words={words} onSave={(text) => change(() => client.setNextAction(key, text))} />}
          <Timeline detail={detail} words={words} channelNames={channelNames} locale={locale} />
          <Composer detail={detail} draft={draft} words={words} onDraft={onDraft} onSubmit={onSubmit} />
        </>
      )}
    </div>
  );
}

function NextAction({ value, busy, words, onSave }: { value: string; busy: boolean; words: MessengerWords; onSave: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState<string | null>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const editing = text !== null;
  const wasEditing = useRef(false);
  useLayoutEffect(() => {
    if (editing) field.current?.focus();
    else if (wasEditing.current) opener.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  if (!editing) {
    return (
      <div className="msgr-next">
        {value && <p><strong>{words.next}:</strong> {value}</p>}
        <Button ref={opener} variant="ghost" className="msgr-quiet" onPress={() => setText(value)} label={value ? `${words.edit}: ${words.nextAction}` : undefined}>{value ? words.edit : words.addNextAction}</Button>
      </div>
    );
  }
  const save = async () => { if (!busy && (await onSave(text))) setText(null); };
  return (
    <form className="msgr-next" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <TextField ref={field} label={words.nextAction} showLabel={false} placeholder={words.nextAction} maxLength={LIMITS.nextAction} value={text} onChange={setText} onKeyDown={(event) => { if (event.key === 'Escape') setText(null); }} />
      <Button type="submit" loading={busy}>{words.save}</Button>
      <Button variant="ghost" className="msgr-quiet" onPress={() => setText(null)}>{words.cancel}</Button>
    </form>
  );
}

function Timeline({ detail, words, channelNames, locale }: { detail: ConversationDetail; words: MessengerWords; channelNames: Readonly<Record<string, string>>; locale: string | undefined }) {
  const { conversation, features } = detail;
  // A feature that is off isn't shown, even when it left something behind.
  const timeline = detail.timeline.filter((item) => item.type !== 'event' || item.kind === 'status' || (item.kind === 'note' ? features.notes : features.nextActions));
  const box = useRef<HTMLDivElement>(null);
  // Starts at the latest thing said, from its first line.
  useLayoutEffect(() => {
    const said = box.current?.querySelectorAll<HTMLElement>('[data-said]');
    const last = said?.[said.length - 1];
    if (box.current && last) box.current.scrollTop = last.offsetTop - 16;
  }, [timeline.length]);

  const entry = (item: TimelineItem) => {
    const time = <time dateTime={item.at}>{fullTime(item.at, words, locale)}</time>;
    if (item.type === 'event' && item.kind !== 'note') {
      const moved = item.kind === 'status' ? readStatusChange(item.text) : null;
      const text = item.kind === 'next-action' ? (item.text === '(cleared)' ? words.nextCleared : `${words.next}: ${item.text}`) : moved ? words.statuses[moved] : item.text;
      return <li key={`event:${item.id}`} className="msgr-event">{text} · {time}</li>;
    }
    const mine = item.type !== 'message';
    const who = item.type === 'message' ? conversation.name : item.type === 'event' ? words.note : item.kind === 'reply' ? words.you : item.kind === 'ack' ? words.ack : words.autoAck;
    const about = item.type === 'message' ? [conversation.topics.length > 1 && item.topic, conversation.channels.length > 1 && (channelNames[item.channel] ?? item.channel)].filter(Boolean).join(' · ') : '';
    return (
      <li key={`${item.type}:${item.id}`} className={`msgr-said${mine ? ' msgr-said--mine' : ''}${item.type === 'event' ? ' msgr-said--note' : ''}`} data-said>
        <p className="msgr-said__top"><strong>{who}</strong> {time}</p>
        {about && <p className="gf-hint">{about}</p>}
        <p className="msgr-text">{item.text}</p>
      </li>
    );
  };
  return (
    <div className="msgr-timeline" ref={box} role="region" aria-label={words.messages} tabIndex={0}>
      <ol>{timeline.map(entry)}</ol>
    </div>
  );
}

function Composer({ detail, draft, words, onDraft, onSubmit }: { detail: ConversationDetail; draft: Draft; words: MessengerWords; onDraft: (change: Partial<Draft>) => void; onSubmit: (kind: 'reply' | 'note') => void }) {
  const { canReply, features, emailConnected, replySubject, conversation } = detail;
  const [subjectShown, setSubjectShown] = useState(draft.subject !== null);
  const name = firstName(conversation.name);
  const cannot = features.replies && !canReply ? (conversation.email && !emailConnected ? words.notConnected : words.noEmail) : '';
  if (!canReply && !features.notes) return cannot ? <p className="msgr-box gf-hint">{cannot}</p> : null;
  const edit = (change: Partial<Draft>) => onDraft({ ...change, failed: undefined, problem: '', notice: '' });
  const working = draft.busy !== undefined;
  const blocked = working || !draft.text.trim();
  return (
    <div className="msgr-box">
      {draft.problem && <p className="gf-alert gf-alert--danger" role="alert">{draft.problem}</p>}
      {canReply && subjectShown && <TextField label={words.subject} maxLength={LIMITS.subject} readOnly={working} value={draft.subject ?? replySubject} onChange={(subject) => edit({ subject })} />}
      <TextField
        multiline
        rows={3}
        label={canReply ? fill(words.replyLabel, { name }) : words.note}
        showLabel={false}
        placeholder={canReply ? fill(words.replyPlaceholder, { name }) : words.notePlaceholder}
        maxLength={LIMITS.reply}
        readOnly={working}
        value={draft.text}
        onChange={(text) => edit({ text })}
      />
      <div className="msgr-send">
        {canReply && !subjectShown && <Button variant="ghost" className="msgr-quiet" onPress={() => setSubjectShown(true)}>{words.subject}</Button>}
        <p className="gf-hint" role="status">{draft.notice || cannot || (canReply ? words.sendHint : '')}</p>
        {features.notes && <Button variant={canReply ? 'outline' : 'solid'} tone={canReply ? 'neutral' : 'primary'} loading={draft.busy === 'note'} disabled={blocked && draft.busy !== 'note'} focusableWhenDisabled onPress={() => onSubmit('note')}>{words.note}</Button>}
        {canReply && <Button loading={draft.busy === 'reply'} disabled={blocked && draft.busy !== 'reply'} focusableWhenDisabled onPress={() => onSubmit('reply')}>{words.send}</Button>}
      </div>
    </div>
  );
}
