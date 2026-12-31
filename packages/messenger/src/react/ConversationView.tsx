'use client';
import { useCallback, useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { Button, Field, TextField } from '@gemsforge/ui';
import { LIMITS, OPEN_STATUSES, isWebLink, readStatusChange } from '../rules.js';
import { STATUSES, type Conversation, type ConversationDetail, type MailLabel, type ReplyRequest, type Status, type TimelineItem } from '../types.js';
import { AttachButton, AttachedFiles, FileList, addFiles } from './Files.js';
import { RequestError, type MessengerClient } from './client.js';
import { LabelPicker, LabelTags, labelsWith } from './Labels.js';
import { Confirm, DraftLink, Failed, Head, IconButton, Loading, SendIcon, TabIcon } from './parts.js';
import { SavedReply, type Checking } from './SavedReply.js';
import { deletionDay, fullTime } from './time.js';
import { fill, firstName, reasonName, type MessengerWords } from './words.js';

/** A link from a conversation to one of the site's own pages. */
export interface ConversationLink {
  label: string;
  href: string;
}

/** What an email can become: sent now, or a draft in the owner's mailbox. */
export type Outcome = 'reply' | 'draft';

/** What is typed for one person, and what happened to it. */
export interface Draft {
  text: string;
  /** With tabs, what is typed as a private note. Kept apart from `text`, so a note is never sent. */
  note?: string;
  /** Null, or blank, keeps the subject that holds the email thread together. */
  subject: string | null;
  /** Files that go with it. They stay in the page until it is sent. */
  files: readonly File[];
  busy?: Outcome | 'note' | undefined;
  failed?: Outcome | 'note' | undefined;
  /** True when no answer came, so it may have worked after all. */
  unknown?: boolean;
  problem?: string;
  notice?: string;
  /** Opens the draft that was just saved. */
  link?: string;
}

/** What happened to one message of a conversation, or is happening. */
export interface MessageMove {
  /** The message being moved. */
  busy?: string | undefined;
  text?: string;
  /** True when `text` says what went wrong. */
  failed?: boolean;
  /** The message that left this conversation, so it goes from the screen before the rest loads again. */
  gone?: string;
  /** The message Undo brings back. */
  undo?: string | undefined;
}

/** Which labels should be on, or off, by id. */
export type WantedLabels = Readonly<Record<string, boolean>>;
/** The label changes of one conversation. */
export interface LabelWork {
  /** Not saved yet. */
  wanted: WantedLabels;
  /** What went wrong last, and everything to do again: these changes, and labels to make with these names. */
  failed?: { text: string; wanted: WantedLabels; create: readonly string[] } | undefined;
}

/** The tabs above the box. */
type Way = 'reply' | 'note' | 'template';

/** Something to go to in the open conversation. */
export type Asked = 'reply' | 'labels';

/** What can happen to a whole conversation. `remove` is for good. */
export type Move = 'trash' | 'restore' | 'remove';

export interface ConversationViewProps {
  conversation: Conversation;
  /** True when it is open from the trash. */
  trashed: boolean;
  client: MessengerClient;
  version: number;
  /** Goes up when the site has something new here. That load never replaces what is on screen with an error. */
  arrivals: number;
  draft: Draft;
  /** Every label there is, or null when the site has none. */
  labels: MailLabel[] | null;
  /** The label changes under way here, and what went wrong with them. */
  labelWork: LabelWork;
  onLabel: (id: string, on: boolean) => void;
  /** Resolves to whether it was made. */
  onCreateLabel: (name: string) => Promise<boolean>;
  onRetryLabels: () => void;
  /** Leaves what failed as it is. */
  onDropLabels: () => void;
  /** The site's own links for this conversation. */
  links: ((conversation: Conversation) => readonly ConversationLink[]) | undefined;
  /** Reply, note and template as tabs above the box. */
  replyTabs: boolean;
  words: MessengerWords;
  channelNames: Readonly<Record<string, string>>;
  locale: string | undefined;
  heading: RefObject<HTMLHeadingElement | null>;
  /** Goes back to the list; hidden while the list is beside the conversation. */
  back: ReactNode;
  reason: (error: unknown) => string;
  onDraft: (change: Partial<Draft>) => void;
  onSubmit: (kind: Outcome | 'note') => void;
  /** Sends an email that was checked first, or saves it as a draft; resolves to what went wrong, or "". */
  onSend: (reply: ReplyRequest, source: Checking['source'], as: Outcome) => Promise<string>;
  /** Moves the conversation out of the list. Rejects when it couldn't. */
  onMove: (move: Move) => Promise<void>;
  /** What happened to one of its messages. */
  message: MessageMove;
  onMoveMessage: (id: string, to: 'trash' | 'restore' | 'undo', emailed: boolean) => void;
  /** `left` when the owner had already gone somewhere else, so the list may hold something newer. */
  onLoaded: (conversation: Conversation, left?: boolean) => void;
  /** Someone wrote since it was opened, and a load just showed it. */
  onNews: (conversation: Conversation) => void;
  /** What a shortcut asked for here, until `onAsked` says it was done. */
  asked: Asked | null;
  onAsked: () => void;
  /** True when the last `version` moved a message, so nothing scrolls. */
  stays: boolean;
}

/** One person: who they are, everything said, the next action, and the reply box. */
export function ConversationView({ conversation, trashed, client, version, stays, arrivals, onNews, draft, labels, labelWork, onLabel, onCreateLabel, onRetryLabels, onDropLabels, links, replyTabs, words, channelNames, locale, heading, back, reason, onDraft, onSubmit, onSend, onMove, message, onMoveMessage, onLoaded, asked, onAsked }: ConversationViewProps) {
  const { key, name, topic, email, phone, status, nextAction } = conversation;
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [changeProblem, setChangeProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState<Checking | null>(null);
  const [way, setWay] = useState<Way>('reply');
  const box = useRef<HTMLDivElement>(null);
  /** The newest load, so an older answer that arrives late is dropped. */
  const loads = useRef(0);
  const opening = useRef<Promise<unknown> | null | undefined>(undefined);

  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; };
  }, []);
  const arrived = useRef(arrivals);
  const loadedVersion = useRef(version);
  /** Set until the result of something the owner did is on screen. `sent` when it added what they typed. */
  const owed = useRef<'' | 'done' | 'sent'>('done');
  /** Every message shown here since it was opened. */
  const seen = useRef<Set<string> | null>(null);
  /** Goes up with each such result, so the messages scroll to it. Nothing else may move them. */
  const [place, setPlace] = useState({ id: 0, sent: false });
  /** What the site last answered, so not what was only taken away here. */
  const answered = useRef<ConversationDetail | null>(null);
  const showDetail = (next: ConversationDetail) => {
    answered.current = next;
    setDetail(next);
    const sent = owed.current === 'sent';
    if (owed.current) setPlace(({ id }) => ({ id: id + 1, sent }));
    owed.current = '';
    const ids = next.timeline.filter((item) => item.type === 'message').map((item) => item.id);
    if (seen.current && !trashed && ids.some((id) => !seen.current!.has(id))) onNews(next.conversation);
    seen.current = new Set([...(seen.current ?? []), ...ids]);
  };
  useEffect(() => {
    let current = true;
    const fromSite = arrived.current !== arrivals;
    const changed = loadedVersion.current !== version;
    loadedVersion.current = version;
    const quiet = fromSite && !changed && detail !== null && !problem;
    arrived.current = arrivals;
    if (changed) owed.current = stays ? owed.current : 'sent';
    else if (!fromSite) owed.current ||= 'done';
    void (async () => {
      try {
        // Opening a new conversation marks it as read, once. If that fails it still opens, and stays New.
        if (opening.current === undefined) opening.current = status === 'new' && !trashed ? client.open(key).catch(() => null) : null;
        await opening.current;
        const load = ++loads.current;
        const next = await client.detail(key, trashed);
        if (!current || load !== loads.current) return;
        showDetail(next);
        setProblem('');
        onLoaded(next.conversation);
      } catch (error) {
        // Without a sign-in the notice says what is wrong, and what is on screen stays, with everything typed in it.
        const keep = error instanceof RequestError && error.refused && detail && !problem;
        if (current && !quiet && !keep) setProblem(reason(error));
      }
    })();
    return () => { current = false; };
    // Only these load it again: `status` changes because of the load itself.
  }, [client, key, version, attempt, arrivals]);

  /** Saves a change to the conversation, then loads what the site now holds. */
  const change = async (save: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setChangeProblem('');
    try {
      await save();
      owed.current ||= 'done';
      const load = ++loads.current;
      const next = await client.detail(key);
      if (load !== loads.current) return true;
      if (!left.current) showDetail(next);
      onLoaded(next.conversation, left.current);
      return true;
    } catch (error) {
      setChangeProblem(reason(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const setStatus = (next: Status) => change(() => client.setStatus(key, next));
  // Close goes away once the conversation is closed, and the focus with it. The status beside it now says so.
  const statusBox = useRef<HTMLSelectElement>(null);
  const closing = useRef(false);
  const close = async () => {
    closing.current = true;
    if (!(await setStatus('closed'))) closing.current = false;
  };
  useLayoutEffect(() => {
    if (!closing.current || status !== 'closed') return;
    closing.current = false;
    if (!document.activeElement || document.activeElement === document.body) statusBox.current?.focus();
  }, [status]);
  const [picking, setPicking] = useState(false);
  const pickerId = useId();
  const labelButton = useRef<HTMLButtonElement>(null);
  const labelBox = useRef<HTMLDivElement>(null);
  // Either button goes away when it is pressed, and the focus with it.
  const triedAgain = useRef(false);
  useLayoutEffect(() => {
    if (!triedAgain.current || labelWork.failed) return;
    triedAgain.current = false;
    if (!document.activeElement || document.activeElement === document.body) (labelBox.current?.querySelector('input') ?? labelButton.current)?.focus();
  }, [labelWork.failed]);
  const canRetry = labelWork.failed && (labelWork.failed.create.length > 0 || labels?.some(({ id }) => id in labelWork.failed!.wanted));
  const shownLabels = (labels ?? []).filter(({ id }) => labelWork.wanted[id] ?? conversation.labels.includes(id)).map(({ id }) => id);
  const has = labelsWith(labels ?? [], conversation.labels);
  const move = async (to: Move) => {
    if (still) return;
    setBusy(true);
    setChangeProblem('');
    try {
      await onMove(to);
    } catch (error) {
      setChangeProblem(reason(error));
      setBusy(false);
    }
  };

  // The moved message had the focus, so the focus goes to what happened, and Undo when there is one.
  const bar = useRef<HTMLDivElement>(null);
  const told = useRef(message);
  const focusBar = useRef(false);
  useLayoutEffect(() => {
    // The load after the move is the last chance: a later check never takes the focus.
    let last = detail === answered.current;
    if (told.current !== message) {
      last = false;
      told.current = message;
      focusBar.current = Boolean(message.text);
      const { gone } = message;
      if (gone !== undefined) setDetail((now) => now && { ...now, timeline: now.timeline.filter((item) => item.type !== 'message' || item.id !== gone) });
    }
    const at = document.activeElement;
    if (!focusBar.current) return;
    // Still on the message that is going: wait for it. Anywhere else, the focus is the owner's.
    focusBar.current = !last && Boolean(at?.closest('.msgr-timeline'));
    if (at && at !== document.body) return;
    (bar.current?.querySelector<HTMLElement>('button') ?? bar.current)?.focus();
  }, [message, detail]);
  const still = busy || message.busy !== undefined;

  // Closing a check gives the focus back to the reply box.
  const wasChecking = useRef(false);
  useLayoutEffect(() => {
    if (!checking && wasChecking.current) box.current?.querySelector('textarea')?.focus();
    wasChecking.current = checking !== null;
  }, [checking]);

  const ways: Way[] = !replyTabs || !detail || trashed ? [] : [
    ...(detail.canReply ? ['reply' as const] : []),
    ...(detail.features.notes ? ['note' as const] : []),
    ...(detail.canReply && detail.features.templates ? ['template' as const] : []),
  ];
  const at = ways.includes(way) ? way : ways[0];
  // Leaving the template tab with Cancel, Edit or Send goes to the reply box. Choosing another tab keeps the focus on it.
  const toBox = useRef(false);
  const atNow = useRef(at);
  atNow.current = at;
  // A template can still be on its way when the owner has moved to another tab. They stay there.
  const backToReply = () => {
    if (atNow.current !== 'template') return;
    toBox.current = true;
    setWay('reply');
  };
  useLayoutEffect(() => {
    if (!toBox.current) return;
    toBox.current = false;
    box.current?.querySelector('textarea')?.focus();
  }, [at]);

  // A reply can be asked for before the conversation has loaded.
  useEffect(() => {
    if (!asked || (asked === 'reply' && !detail && !problem)) return;
    if (asked === 'reply' && !checking && at !== 'reply' && ways.includes('reply')) {
      setWay('reply');
      return;
    }
    if (asked === 'reply') box.current?.querySelector('textarea')?.focus();
    else if (picking) labelBox.current?.querySelector('input')?.focus();
    else setPicking(true);
    onAsked();
  }, [asked, detail, problem, at]);

  const preview = useCallback((reply: ReplyRequest) => client.preview(key, reply), [client, key]);
  const features = detail?.features;
  const statuses = STATUSES.filter((value) => value !== 'spam' || features?.spam || status === 'spam');
  const check = (what: Checking, { canDraft }: ConversationDetail, close: () => void, inTab = false) => (
    <SavedReply
      preview={preview}
      checking={what}
      files={what.source === 'quickReply' ? [] : draft.files}
      locale={locale}
      typed={{ text: draft.text, ...(draft.subject && { subject: draft.subject }) }}
      client={client}
      words={words}
      reason={reason}
      canDraft={canDraft}
      onSend={async (reply, source, as) => {
        const failure = await onSend(reply, source, as);
        if (!failure) close();
        return failure;
      }}
      onEdit={draft.text.trim() ? undefined : (text, subject) => { onDraft({ text, subject, notice: '', link: '' }); close(); }}
      onClose={close}
      inTab={inTab}
    />
  );
  const composer = (loaded: ConversationDetail, only?: 'reply' | 'note') => <Composer box={box} detail={loaded} only={only} links={links?.(conversation) ?? NO_LINKS} draft={draft} words={words} locale={locale} onDraft={onDraft} onSubmit={onSubmit} onCheck={setChecking} />;
  const wayNames: Record<Way, string> = { reply: words.replyTab, note: words.note, template: words.templateTab };
  return (
    <div className="msgr-talk">
      <Head
        back={back}
        title={topic || name}
        heading={heading}
        actions={detail && (trashed ? (
          <>
            <IconButton icon="restore" label={words.restore} disabled={still} onPress={() => void move('restore')} />
            <Confirm icon="remove" label={words.deleteForever} question={words.deleteQuestion} action={words.remove} busy={still} words={words} onConfirm={() => void move('remove')} />
          </>
        ) : (
          <>
            <Field label={words.status} showLabel={false}>
              <select ref={statusBox} className="gf-input" value={status} aria-disabled={busy || undefined} onChange={(event) => { if (!busy) void setStatus(event.currentTarget.value as Status); }}>
                {statuses.map((value) => <option key={value} value={value}>{words.statuses[value]}</option>)}
              </select>
            </Field>
            {status !== 'closed' && <IconButton icon="close" label={words.close} disabled={busy} onPress={() => void close()} />}
            {features?.trash && <IconButton icon="trash" label={words.toTrash} disabled={still} onPress={() => void move('trash')} />}
          </>
        ))}
      >
        <p className="gf-hint">
          {[topic && name !== email && name, email].filter(Boolean).join(' · ')}
          {phone && <>{(topic || email) && ' · '}<a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></>}
        </p>
        {labels && (has.length > 0 || !trashed) && (
          <div className="msgr-labels">
            <LabelTags labels={has} />
            {!trashed && <Button ref={labelButton} variant="ghost" className="msgr-quiet" aria-expanded={picking} aria-controls={picking ? pickerId : undefined} onPress={() => setPicking(!picking)}>{words.labels}</Button>}
          </div>
        )}
      </Head>
      {labels && picking && !trashed && (
        <div ref={labelBox}>
          <LabelPicker id={pickerId} labels={labels} on={shownLabels} busy={Object.keys(labelWork.wanted).length > 0} words={words} onChange={onLabel} onCreate={onCreateLabel} onClose={() => { setPicking(false); labelButton.current?.focus(); }} />
        </div>
      )}
      {labels && labelWork.failed && !trashed && (
        <div className="gf-alert gf-alert--danger msgr-note-bar" role="alert">
          <span>{labelWork.failed.text}</span>
          <div className="msgr-note-actions">
            {canRetry && <Button variant="outline" tone="neutral" onPress={() => { triedAgain.current = true; onRetryLabels(); }}>{words.retry}</Button>}
            <Button variant="ghost" className="msgr-quiet" onPress={() => { triedAgain.current = true; onDropLabels(); }}>{words.dismiss}</Button>
          </div>
        </div>
      )}
      {changeProblem && <p className="gf-alert gf-alert--danger msgr-note-bar" role="alert">{changeProblem}</p>}
      {message.text && (
        <div className="msgr-notice" role={message.failed ? 'alert' : 'status'} ref={bar} tabIndex={-1} data-failed={message.failed || undefined}>
          <span>{message.text}</span>
          {message.undo !== undefined && <Button variant="ghost" className="msgr-quiet" disabled={still} focusableWhenDisabled onPress={() => onMoveMessage(message.undo!, 'undo', false)}>{words.undo}</Button>}
        </div>
      )}
      {problem ? (
        <Failed title={words.openFailed} problem={problem} words={words} onRetry={() => { heading.current?.focus(); setProblem(''); setAttempt((n) => n + 1); }} />
      ) : !detail ? (
        <Loading words={words} />
      ) : checking && detail.canReply ? (
        check(checking, detail, () => setChecking(null))
      ) : (
        <>
          {at !== 'template' && detail.features.nextActions && !trashed && <NextAction value={nextAction} busy={busy} words={words} onSave={(text) => change(() => client.setNextAction(key, text))} />}
          {at !== 'template' && <Timeline
            detail={detail}
            place={place}
            words={words}
            channelNames={channelNames}
            locale={locale}
            readFile={(message, id) => client.file(key, message, id, trashed)}
            reason={reason}
            // Not `loading`: that announces the button itself, which is gone once the message has moved.
            moveMessage={detail.features.trash && (!trashed || conversation.messageCount > 1) ? (item) => (
              <IconButton quiet icon={trashed ? 'restore' : 'trash'} label={trashed ? words.restoreMessage : words.trashMessage} disabled={still || draft.busy !== undefined} onPress={() => onMoveMessage(item.id, trashed ? 'restore' : 'trash', item.emailed)} />
            ) : undefined}
          />}
          {trashed
            ? conversation.deletedAt && <p className="msgr-box gf-hint">{fill(words.deletesOn, { date: deletionDay(conversation.deletedAt, detail.trashDays, locale) })}</p>
            : ways.length > 1 ? (
              <Tabs className="msgr-ways" data-fills={at === 'template' || undefined} selectedKey={at!} onSelectionChange={(next) => { setWay(next as Way); if (!draft.busy) onDraft({ notice: '', link: '' }); }}>
                <TabList className="msgr-tabs" aria-label={words.answerWith}>
                  {ways.map((id) => <Tab key={id} id={id} className="msgr-tab" isDisabled={id === 'template' && draft.busy !== undefined}><TabIcon of={id} /><span className="msgr-word">{wayNames[id]}</span></Tab>)}
                </TabList>
                {ways.map((id) => (
                  <TabPanel key={id} id={id} className="msgr-way">
                    {id === 'template' ? check({ source: 'template', id: '', title: words.templateTab }, detail, backToReply, true) : composer(detail, id)}
                  </TabPanel>
                ))}
              </Tabs>
            ) : composer(detail, ways[0] === 'template' ? undefined : ways[0])}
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

type MessageItem = Extract<TimelineItem, { type: 'message' }>;
interface TimelineProps {
  detail: ConversationDetail;
  /** Changes when the result of something the owner did is on screen. */
  place: { id: number; sent: boolean };
  words: MessengerWords;
  channelNames: Readonly<Record<string, string>>;
  locale: string | undefined;
  /** Reads a file that came with a message. */
  readFile: (message: string, id: string) => Promise<Blob>;
  reason: (error: unknown) => string;
  /** The button that moves one message; left out when that isn't possible. */
  moveMessage: ((item: MessageItem) => ReactNode) | undefined;
}

function Timeline({ detail, place, words, channelNames, locale, readFile, reason, moveMessage }: TimelineProps) {
  const { conversation, features } = detail;
  // A feature that is off isn't shown, even when it left something behind.
  const timeline = detail.timeline.filter((item) => item.type !== 'event' || item.kind === 'status' || item.kind === 'draft' || (item.kind === 'note' ? features.notes : features.nextActions));
  const box = useRef<HTMLDivElement>(null);
  const [fresh, setFresh] = useState(false);
  const latest = (which = '[data-said]') => [...(box.current?.querySelectorAll<HTMLElement>(which) ?? [])].pop();
  const received = () => latest('[data-said="message"]');
  const inView = (item: HTMLElement) => box.current!.scrollTop + box.current!.clientHeight >= item.offsetTop + Math.min(item.offsetHeight, 120);
  const goTo = (item: HTMLElement | undefined) => {
    if (box.current && item) box.current.scrollTop = item.offsetTop - 16;
    setFresh(false);
  };
  // Starts at the latest thing said, from its first line, and goes there after the owner adds something. What arrives by
  // itself, a message, an automatic reply or a change made elsewhere, never moves what they are reading.
  const last = timeline[timeline.length - 1];
  const lastId = last ? `${last.type}:${last.id}` : '';
  const messages = timeline.filter((item) => item.type === 'message').map((item) => item.id);
  const before = useRef({ place: -1, lastId: '' });
  const known = useRef(new Set<string>());
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { place: place.id, lastId };
    const wrote = messages.some((id) => !known.current.has(id));
    for (const id of messages) known.current.add(id);
    // What they sent may be here already, from a check that came before its answer.
    if (was.place !== place.id && (place.sent || was.lastId !== lastId)) {
      goTo(latest());
      return;
    }
    const item = received();
    if (wrote && item && !inView(item)) setFresh(true);
  }, [lastId, messages.join(), place]);

  const entry = (item: TimelineItem) => {
    const time = <time dateTime={item.at}>{fullTime(item.at, words, locale)}</time>;
    if (item.type === 'event' && item.kind !== 'note') {
      if (item.kind === 'draft') return <li key={`event:${item.id}`} className="msgr-event">{words.draftLine} · {isWebLink(item.text) && <><DraftLink url={item.text} words={words} /> · </>}{time}</li>;
      const moved = item.kind === 'status' ? readStatusChange(item.text) : null;
      const text = item.kind === 'next-action' ? (item.text === '(cleared)' ? words.nextCleared : `${words.next}: ${item.text}`) : moved ? [words.statuses[moved.status], reasonName(words, moved.why)].filter(Boolean).join(' · ') : item.text;
      return <li key={`event:${item.id}`} className="msgr-event">{text} · {time}</li>;
    }
    const mine = item.type !== 'message';
    const who = item.type === 'message' ? conversation.name : item.type === 'event' ? words.note : item.kind === 'reply' ? words.you : item.kind === 'ack' ? words.ack : words.autoAck;
    const about = item.type === 'message' ? [conversation.topics.length > 1 && item.topic, conversation.channels.length > 1 && (channelNames[item.channel] ?? item.channel)].filter(Boolean).join(' · ') : '';
    return (
      <li key={`${item.type}:${item.id}`} className={`msgr-said${mine ? ' msgr-said--mine' : ''}${item.type === 'event' ? ' msgr-said--note' : ''}`} data-said={item.type}>
        <div className="msgr-said__top"><strong>{who}</strong> <span>{time}{item.type === 'message' && moveMessage?.(item)}</span></div>
        {about && <p className="gf-hint">{about}</p>}
        {item.text && <p className="msgr-text">{item.text}</p>}
        {item.type === 'message' && item.files && <FileList files={item.files} words={words} locale={locale} read={(id) => readFile(item.id, id)} reason={reason} />}
        {item.type === 'reply' && item.files && <FileList files={item.files} words={words} locale={locale} />}
      </li>
    );
  };
  return (
    <div className="msgr-timeline" ref={box} role="region" aria-label={words.messages} tabIndex={0} onScroll={() => { const item = fresh && received(); if (item && inView(item)) setFresh(false); }}>
      <ol>{timeline.map(entry)}</ol>
      {fresh && <div className="msgr-fresh"><Button onPress={() => { goTo(received()); box.current?.focus({ preventScroll: true }); }}>{words.newMessages}</Button></div>}
    </div>
  );
}

const NO_LINKS: readonly ConversationLink[] = [];

interface ComposerProps {
  box: RefObject<HTMLDivElement | null>;
  detail: ConversationDetail;
  /** With tabs, what this box is for. Without, it is for both. */
  only: 'reply' | 'note' | undefined;
  links: readonly ConversationLink[];
  draft: Draft;
  words: MessengerWords;
  locale: string | undefined;
  onDraft: (change: Partial<Draft>) => void;
  onSubmit: (kind: Outcome | 'note') => void;
  onCheck: (checking: Checking) => void;
}

function Composer({ box, detail, only, links, draft, words, locale, onDraft, onSubmit, onCheck }: ComposerProps) {
  const { features, emailConnected, replySubject, quickReplies, conversation } = detail;
  const canReply = detail.canReply && only !== 'note';
  const canDraft = detail.canDraft && canReply;
  const attach = canReply ? detail.attach : null;
  const canNote = features.notes && only !== 'reply';
  const typed = only === 'note' ? draft.note ?? '' : draft.text;
  /** With tabs, a note that wasn't saved says so in its own tab. A reply that wasn't sent says so in both. */
  const problem = only === 'reply' && draft.failed === 'note' ? '' : draft.problem;
  const [subjectShown, setSubjectShown] = useState(draft.subject !== null);
  const subjectField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // The Subject button goes away when it is pressed, so the focus goes to the field it opened.
  const toSubject = useRef(false);
  useLayoutEffect(() => {
    if (toSubject.current) subjectField.current?.focus();
    toSubject.current = false;
  }, [subjectShown]);
  const attachButton = useRef<HTMLButtonElement>(null);
  const name = firstName(conversation.name);
  const cannot = features.replies && !detail.canReply ? (conversation.email && !emailConnected ? words.notConnected : words.noEmail) : '';
  if (!canReply && !canNote) return cannot ? <p className="msgr-box gf-hint">{cannot}</p> : null;
  const edit = (change: Partial<Draft>) => onDraft({ ...change, failed: undefined, problem: '', notice: '', link: '' });
  const working = draft.busy !== undefined;
  const blocked = working || !typed.trim();
  const setFiles = (files: File[], problem = '') => onDraft({ files, failed: undefined, problem, notice: fill(words.attached, { count: files.length }), link: '' });
  // A quick reply only says "got it", so it is offered while an answer is owed and nothing is typed or attached.
  const quick = canReply && !draft.text && !draft.files.length && OPEN_STATUSES.includes(conversation.status) ? quickReplies : [];
  return (
    <div className="msgr-box" ref={box}>
      {problem && <p className="gf-alert gf-alert--danger" role="alert">{problem}</p>}
      {quick.length > 0 && (
        <div className="msgr-quick" role="group" aria-label={words.quickReply}>
          {quick.map(({ id, label }) => <Button key={id} variant="outline" tone="neutral" disabled={working} focusableWhenDisabled onPress={() => onCheck({ source: 'quickReply', id, title: label })}>{label}</Button>)}
        </div>
      )}
      {canReply && !only && subjectShown && <TextField ref={subjectField} label={words.subject} maxLength={LIMITS.subject} readOnly={working} value={draft.subject ?? replySubject} onChange={(subject) => edit({ subject })} />}
      <div className={only && 'msgr-letter'}>
        {canReply && only && (
          <>
            <p className="msgr-letter__row"><span className="gf-label">{words.to}</span><span className="msgr-letter__to"><b>{conversation.name || conversation.email}</b>{conversation.name && <> &lt;{conversation.email}&gt;</>}</span></p>
            <div className="msgr-letter__row"><TextField label={words.subject} maxLength={LIMITS.subject} readOnly={working} value={draft.subject ?? replySubject} onChange={(subject) => edit({ subject })} /></div>
          </>
        )}
        <TextField
          multiline
          rows={3}
          label={canReply ? fill(words.replyLabel, { name }) : words.note}
          showLabel={false}
          placeholder={canReply ? fill(words.replyPlaceholder, { name }) : words.notePlaceholder}
          maxLength={LIMITS.reply}
          readOnly={working}
          value={typed}
          onChange={(text) => edit(only === 'note' ? { note: text } : { text })}
        />
        {attach && draft.files.length > 0 && (
          <AttachedFiles
            files={draft.files}
            busy={working}
            words={words}
            locale={locale}
            onRemove={(file) => {
              const left = draft.files.filter((one) => one !== file);
              setFiles(left);
              if (!left.length) attachButton.current?.focus();
            }}
          />
        )}
        <div className="msgr-send">
          {(canReply || links.length > 0) && (
            <div className="msgr-tools">
              {canReply && !only && !subjectShown && <Button variant="ghost" className="msgr-quiet" onPress={() => { toSubject.current = true; setSubjectShown(true); }}>{words.subject}</Button>}
              {canReply && !only && features.templates && <Button variant="ghost" className="msgr-quiet" disabled={working} focusableWhenDisabled onPress={() => onCheck({ source: 'template', id: '', title: words.template })}>{words.template}</Button>}
              {attach && <AttachButton buttonRef={attachButton} rules={attach} busy={working} words={words} onPick={(picked) => { const { files, problem } = addFiles(draft.files, picked, attach, words, locale); setFiles(files, problem); }} />}
              {canReply && <Button variant="ghost" className="msgr-quiet" disabled={blocked} focusableWhenDisabled onPress={() => onCheck({ source: 'typed', id: '', title: words.preview })}>{words.preview}</Button>}
              {links.map(({ label, href }) => <Button key={href} variant="ghost" className="msgr-quiet" href={href}>{label}</Button>)}
            </div>
          )}
          <p className="gf-hint" role="status">{only === 'note' && !draft.notice && !cannot && <TabIcon of="note" />}{draft.notice || cannot || (canReply ? words.sendHint : only === 'note' ? words.noteHint : '')}{draft.link && isWebLink(draft.link) && <>{' '}<DraftLink url={draft.link} words={words} /></>}</p>
          {canNote && <Button variant={canReply ? 'outline' : 'solid'} tone={canReply ? 'neutral' : 'primary'} loading={draft.busy === 'note'} disabled={blocked && draft.busy !== 'note'} focusableWhenDisabled onPress={() => onSubmit('note')}>{only === 'note' ? words.saveNote : words.note}</Button>}
          {canDraft && <Button {...(only ? { variant: 'ghost', className: 'msgr-quiet' } : { variant: 'outline', tone: 'neutral' })} loading={draft.busy === 'draft'} disabled={blocked && draft.busy !== 'draft'} focusableWhenDisabled onPress={() => onSubmit('draft')}>{words.saveDraft}</Button>}
          {canReply && <Button loading={draft.busy === 'reply'} disabled={blocked && draft.busy !== 'reply'} focusableWhenDisabled onPress={() => onSubmit('reply')}>{only ? <><SendIcon /><span className="msgr-word">{words.send}</span></> : words.send}</Button>}
        </div>
      </div>
    </div>
  );
}
