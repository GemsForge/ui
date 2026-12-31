'use client';
// The messenger's screens (GemsForge/ui#207, #208, #217). Contract: stories/Messenger.screen.json. Built from @gemsforge/ui parts
// inside its ListDetailLayout: the list stays on the left and the open conversation is on the right, or one at a time
// when there isn't room for both. Styled by ../../styles.css, through @gemsforge/tokens only.
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Button, ListDetailLayout } from '@gemsforge/ui';
import { compareConversations } from '../rules.js';
import type { BatchChange, BatchUndo, Conversation, ConversationList, MailLabel, NewEmailRequest, ReplyRequest, Status } from '../types.js';
import { inParts, tellBatch } from './batch.js';
import { BatchBar, BatchLabels } from './BatchTools.js';
import { NO_FILTERS, RequestError, createClient, type Access, type ListQuery, type View } from './client.js';
import { ConversationView, type Asked, type ConversationLink, type Draft, type LabelWork, type MessageMove, type Move, type Outcome, type WantedLabels } from './ConversationView.js';
import { Filters, Views } from './Filters.js';
import { NO_EMAIL, NewEmail, hasWords, type NewEmailDraft } from './NewEmail.js';
import { Confirm, Failed, IconButton, Loading } from './parts.js';
import { useRefresh } from './refresh.js';
import { Rows } from './Rows.js';
import { ShortcutHelp, useShortcutSwitch, useShortcuts, type ShortcutKey } from './shortcuts.js';
import { useTemplates } from './Templates.js';
import { fill, withDefaults, type OwnWords } from './words.js';

export interface MessengerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
  /** Where the site mounts the messenger's API. */
  basePath?: string;
  /** The page's h1. Leave it out when the page already has one. */
  title?: ReactNode;
  /** The site's own words; anything left out keeps its default. */
  words?: OwnWords;
  /** Names for the site's channels, for example `{ form: 'Contact form' }`. */
  channelNames?: Readonly<Record<string, string>>;
  /** Where the owner connects the site's email account; shown when it isn't connected. */
  connectHref?: string;
  /** The site's sign-in page, for when the owner's sign-in ended. It opens in a new tab. Without it they can reload the page. */
  signInHref?: string;
  /** Links to the site's own tools for the open conversation, shown beside the reply tools. */
  links?: (conversation: Conversation) => readonly ConversationLink[];
  /** Shows Reply, Private note and Send a template as tabs above the box, each with its own text. Off unless set. */
  replyTabs?: boolean;
  /** On a phone, shows the lists, each status, the tabs and Send as their icon alone. Screen readers still hear the names. Off unless set. */
  phoneIcons?: boolean;
  /** Language for dates and times, for example "en-GB". Defaults to the browser's. */
  locale?: string;
  /** Seconds between checks for new messages while the page is visible. 0 turns them off. Each check reads the site's database. */
  refreshSeconds?: number;
  /** Replaces the browser's fetch, for demos and tests. */
  fetch?: typeof fetch;
}

const SEARCH_DELAY = 250;
/** How often to look for a new sign-in when a site turned the checks off. */
const SIGN_IN_SECONDS = 60;
const NO_DRAFT: Draft = { text: '', subject: null, files: [] };
const NO_LABELS: MailLabel[] = [];
const NO_WORK: LabelWork = { wanted: {} };
const NO_MOVE: MessageMove = {};
/** The same person can have one conversation in the trash and another outside it. */
const viewOf = ({ key, deletedAt }: Conversation): string => `${deletedAt === null ? 'open' : 'trash'}:${key}`;
/** True when the layout is hiding this pane because there is only room for the other one. */
const isHidden = (pane: Element | null | undefined): boolean => Boolean(pane && getComputedStyle(pane).display === 'none');
/** Changes when someone writes. */
const mark = (row: Conversation): string => `${row.messageCount} ${row.lastAt}`;
const same = (a: Conversation, b: Conversation): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The list, search, filters and open conversation for one site. */
export function Messenger({ basePath = '/api/messenger', title, words: ownWords, channelNames = {}, connectHref, signInHref, links, replyTabs = false, phoneIcons = false, locale, refreshSeconds = 60, fetch: ownFetch, className, ...rest }: MessengerProps) {
  const words = useMemo(() => withDefaults(ownWords), [ownWords]);
  const fetchRef = useRef(ownFetch);
  fetchRef.current = ownFetch;
  /** Goes up when a change starts and when it ends, so an answer from before it is never shown after it. */
  const changes = useRef(0);
  /** The `version` of the answer that is completely on screen. Empty after any change here. */
  const known = useRef('');
  /** Goes up when a check has been shown. */
  const landed = useRef(0);
  const [access, setAccess] = useState<Access>('ok');
  const accessNow = useRef<Access>('ok');
  const accessRoot = useRef<HTMLDivElement>(null);
  const accessBox = useRef<HTMLDivElement>(null);
  /** What had the focus before the sign-in notice did. */
  const beforeNotice = useRef<HTMLElement | null>(null);
  /** True when the notice goes away while it has the focus. */
  const leftNotice = useRef(false);
  /** Goes up when the sign-in is back. What failed before that is asked for again, so it isn't shown as an error. */
  const [returns, setReturns] = useState(0);
  const returnsNow = useRef(0);
  const onAccess = useCallback((next: Access) => {
    if (next === accessNow.current) return;
    accessNow.current = next;
    setAccess(next);
    leftNotice.current = Boolean(accessBox.current?.contains(document.activeElement));
    if (next !== 'ok') return;
    setReturns(++returnsNow.current);
    if (!shown.current.busy && (shown.current.problem || !shown.current.list)) setAttempt((n) => n + 1);
    // What couldn't be opened or loaded meanwhile is asked for again.
    setMoreProblem('');
    setArrivals((n) => n + 1);
  }, []);
  const client = useMemo(() => createClient(basePath, async (input, init) => {
    const isChange = init?.method !== 'GET';
    if (isChange) changes.current++;
    try {
      return await (fetchRef.current ?? fetch)(input, init);
    } finally {
      if (isChange) changes.current++;
      if (isChange) known.current = '';
    }
  }, onAccess), [basePath, onAccess]);
  const reason = (error: unknown, unanswered = words.noAnswer): string => (error instanceof RequestError && error.answered ? error.message : unanswered);

  const [query, setQuery] = useState<ListQuery>(NO_FILTERS);
  const [list, setList] = useState<ConversationList | null>(null);
  const [busy, setBusy] = useState(true);
  const [problem, setProblem] = useState('');
  /** `returns` when that went wrong. */
  const [problemAt, setProblemAt] = useState(0);
  /** What the list on screen was asked for. */
  const listed = useRef('');
  const [moreProblem, setMoreProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const inTrash = query.status === 'trash';
  const [open, setOpen] = useState<Conversation | null>(null);
  /** True while the templates are shown instead of the conversations. */
  const [onTemplates, setOnTemplates] = useState(false);
  /** What just happened to a conversation that left the list. `undo` brings back just that. */
  const [notice, setNotice] = useState<{ text: string; failed?: boolean; /** Already announced, so not again. */ said?: boolean; undo?: { key: string; at: string | undefined }; batch?: { undo: BatchUndo[]; names: Readonly<Record<string, string>> } } | null>(null);
  const [noticeBusy, setNoticeBusy] = useState(false);
  /** True while a new email is written in the place of a conversation. What is typed stays when the owner looks elsewhere. */
  const [writing, setWriting] = useState(false);
  const [newEmail, setNewEmail] = useState<NewEmailDraft>(NO_EMAIL);
  const sendingNew = useRef(false);
  const newButton = useRef<HTMLButtonElement>(null);
  /** Set when the next conversation on screen gets the focus, or the New email button does. */
  const focusNext = useRef<'conversation' | 'button' | null>(null);
  /** What is typed for each person, kept while the owner reads other conversations. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  /** Goes up when a conversation changed here, so an open one loads again. */
  const [versions, setVersions] = useState<Readonly<Record<string, { id: number; stays: boolean }>>>({});
  /** Goes up when the open conversation changed on the site, so it loads again without a word if that fails. */
  const [arrivals, setArrivals] = useState(0);
  /** Set while the list on screen is out of order, because showing the new one would move it. `news` when someone wrote. */
  const [behind, setBehind] = useState<{ news: boolean } | null>(null);
  /** What a screen reader hears. A new `id` says the same words again. */
  const [said, setSaid] = useState({ id: 0, text: '' });
  const say = (text: string) => setSaid((now) => ({ id: now.id + 1, text }));

  /** Label changes, by conversation. The ref holds what the state shows, for the loop that saves them. */
  const [labelWork, setLabelWork] = useState<Readonly<Record<string, LabelWork>>>({});
  const labelNow = useRef(labelWork);
  const labeling = useRef(new Set<string>());
  /** What happened to one message, by conversation. */
  const [moves, setMoves] = useState<Readonly<Record<string, MessageMove>>>({});
  const moving = useRef(new Set<string>());

  /** The keys of the selected rows. One that leaves the list, for example through a filter, leaves this too. */
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  /** Whose labels are being changed: everyone selected, or the one with this key. `from` gets the focus back. */
  const [labelsFor, setLabelsFor] = useState<{ key: string | null; from: HTMLElement | null } | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  /** Batches wait for each other, so closing one after the other by keyboard loses none. */
  const batches = useRef<Promise<unknown>>(Promise.resolve());
  const batching = useRef(new Set<string>());
  /** The row to go to when the one with the focus leaves the list. */
  const nextRow = useRef<string | null>(null);
  const [asked, setAsked] = useState<{ view: string; what: Asked } | null>(null);
  const [shortcutsOn, setShortcutsOn] = useShortcutSwitch();
  const [helping, setHelping] = useState(false);
  const helpFrom = useRef<HTMLElement | null>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const labelsButton = useRef<HTMLButtonElement>(null);
  const batchLabelsId = useId();

  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const noticeBox = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  /** True when a conversation left the list while the list was hidden, so its place needs putting back. */
  const leftNarrow = useRef(false);
  const returnTo = useRef<string | null>(null);
  /** The conversation on screen now, for an answer that comes late. */
  const openView = useRef<string | null>(null);
  openView.current = onTemplates || !open ? null : viewOf(open);
  const request = useRef(0);
  const searched = useRef(query.q);
  const showsTrash = useRef(inTrash);
  showsTrash.current = inTrash;
  const sending = useRef(new Set<string>());
  /** The status each person is counted under in `list.counts`. */
  const counted = useRef(new Map<string, Status>());
  /** The new messages already announced, by conversation. */
  const announced = useRef(new Map<string, string>());
  /** The row that gets the focus when the button the owner pressed is gone: New messages, Try again, or the last More. */
  const toRow = useRef<'first' | { key: string } | null>(null);
  /** What is on screen now, for an answer that comes late. */
  const shown = useRef({ list, open, behind, onTemplates, writing, busy, problem });
  shown.current = { list, open, behind, onTemplates, writing, busy, problem };

  useEffect(() => {
    const id = ++request.current;
    setBusy(true);
    const timer = setTimeout(async () => {
      searched.current = query.q;
      try {
        const next = await client.list(query);
        if (id !== request.current) return;
        counted.current = new Map(next.conversations.map((row) => [row.key, row.status]));
        listed.current = JSON.stringify(query);
        setList(next);
        setProblem('');
        setMoreProblem('');
        setBehind(null);
        known.current = '';
        say(fill(words.found, { count: next.conversations.length }));
        if (scroller.current) scroller.current.scrollTop = 0;
      } catch (error) {
        if (id === request.current) {
          // The notice says why. The list it was about to replace stays, when it is still the one that was asked for.
          setProblem(accessNow.current !== 'ok' && listed.current === JSON.stringify(query) ? '' : reason(error));
          setProblemAt(returnsNow.current);
        }
      }
      if (id === request.current) setBusy(false);
    }, query.q === searched.current ? 0 : SEARCH_DELAY);
    return () => {
      clearTimeout(timer);
      request.current++;
    };
    // `reason` only reads words, which never need a new request.
  }, [client, query, attempt]);

  const more = async () => {
    if (!list?.nextCursor || busy) return;
    const id = ++request.current;
    setBusy(true);
    try {
      const next = await client.list(query, list.nextCursor);
      if (id !== request.current) return;
      const seen = new Set(list.conversations.map((row) => row.key));
      const added = next.conversations.filter((row) => !seen.has(row.key));
      for (const row of added) counted.current.set(row.key, row.status);
      setList({ ...next, conversations: [...list.conversations, ...added] });
      setMoreProblem('');
      // The More button goes away with the last page.
      if (!next.nextCursor) toRow.current = { key: (added[0] ?? list.conversations[list.conversations.length - 1]!).key };
      known.current = '';
      say(fill(words.found, { count: list.conversations.length + added.length }));
    } catch (error) {
      if (id === request.current) setMoreProblem(reason(error));
    }
    if (id === request.current) setBusy(false);
  };

  /** Shows a changed conversation in the list and the counts, without moving any row. */
  const update = useCallback((next: Conversation) => {
    const view = viewOf(next);
    setOpen((now) => (now && viewOf(now) === view ? next : now));
    // An answer about the conversation outside the trash says nothing about the one in it.
    if ((next.deletedAt !== null) !== showsTrash.current) return;
    const before = counted.current.get(next.key);
    counted.current.set(next.key, next.status);
    setList((now) => now && {
      ...now,
      conversations: now.conversations.map((row) => (viewOf(row) === view ? next : row)),
      counts: before && before !== next.status ? { ...now.counts, [before]: Math.max(0, now.counts[before] - 1), [next.status]: now.counts[next.status] + 1 } : now.counts,
    });
  }, []);

  const loaded = (next: Conversation, left = false) => {
    if (left) {
      // A check may have brought something newer meanwhile. The next one looks again, whatever this answer says.
      known.current = '';
      if (shown.current.list?.conversations.some((row) => viewOf(row) === viewOf(next) && row.lastAt > next.lastAt)) return;
    }
    update(next);
  };

  /** True while the owner is somewhere in the list, so new rows would move what they are reading or about to press. */
  const inUse = (): boolean => {
    const box = scroller.current;
    if (!box || !shown.current.list?.conversations.length) return false;
    if (isHidden(box.closest('.gf-list-detail__list'))) return listScroll.current > 0;
    return box.scrollTop > 0 || box.contains(document.activeElement) || box.matches(':hover');
  };
  /** Says once that these people wrote. */
  const announce = (...news: Conversation[]) => {
    if (news.some((row) => announced.current.get(row.key) !== mark(row))) say(words.newMessages);
    for (const row of news) announced.current.set(row.key, mark(row));
  };
  /** Asks for what changed. Rows change in place at once; the order changes only while nobody is using the list. */
  useRefresh(refreshSeconds || (access === 'ok' ? 0 : SIGN_IN_SECONDS), async (isLatest) => {
    // While a message is moving, nobody can tell one that comes back from a new one.
    if (busy || moving.current.size || batching.current.size) return;
    if (problem || !list) {
      // Only to see whether the sign-in is back: then `onAccess` loads the list.
      if (access !== 'ok') await client.list(query);
      return;
    }
    const [id, change] = [request.current, changes.current];
    const next = await client.refresh(query, list.conversations.length, open?.key ?? '', known.current);
    // Something newer was asked for or changed since: this answer may be older than what is on screen.
    if (!isLatest() || id !== request.current || change !== changes.current || 'unchanged' in next) return;
    const now = shown.current;
    if (!now.list) return;
    const rows = now.list.conversations;
    const order = compareConversations(query.sort);
    const last = rows[rows.length - 1];
    const byKey = new Map(rows.map((row) => [row.key, row]));
    // Nothing in the trash is new. On a very long list an old message can drop out as a new one comes in, so the number alone doesn't tell.
    const wrote = (row: Conversation, before: Conversation | undefined) => row.deletedAt === null && (before
      ? row.messageCount > before.messageCount || (row.status === 'new' && row.lastAt > before.lastAt && row.preview !== before.preview)
      : row.newCount > 0 && !(now.list!.nextCursor && !last));
    // A row past the last one on screen isn't new: it belongs to a page that isn't loaded.
    const moved = next.conversations.filter((row) => {
      const before = byKey.get(row.key);
      return before ? wrote(row, before) : !(now.list!.nextCursor && last && order(row, last) > 0);
    });
    const reading = next.open && next.open.key === now.open?.key ? next.open : null;
    const stale = Boolean(reading && !same(reading, now.open!));

    const news = moved.filter((row) => wrote(row, byKey.get(row.key)));
    if (reading && wrote(reading, now.open!) && !news.some((row) => row.key === reading.key)) news.push(reading);
    // Someone who wrote can also be outside this list, or further down than what is loaded: then only the count shows it.
    const elsewhere = !news.length && next.counts.new > now.list.counts.new;
    if (elsewhere) say(words.newMessages);
    announce(...news);

    const fresh = new Map([...next.conversations, ...(reading ? [reading] : [])].map((row) => [row.key, row]));
    // Someone already at the top who writes again moves nothing, unless the top is out of sight.
    const listed = new Set(next.conversations.map((row) => row.key));
    const kept = rows.filter((row) => listed.has(row.key));
    const jumps = (scroller.current?.scrollTop ?? 0) > 0 || moved.some((row) => !byKey.has(row.key)) || next.conversations.filter((row) => byKey.has(row.key)).some((row, i) => row.key !== kept[i]!.key);
    const isBehind = now.behind !== null || (moved.length > 0 && jumps);
    const reorder = isBehind && (now.onTemplates || !inUse());
    for (const row of fresh.values()) counted.current.set(row.key, row.status);
    landed.current++;
    setList(reorder ? next : { ...next, conversations: rows.map((row) => fresh.get(row.key) ?? row), nextCursor: now.list.nextCursor });
    setBehind(isBehind && !reorder ? { news: Boolean(now.behind?.news) || moved.some((row) => news.includes(row)) } : null);
    if (stale) setArrivals((n) => n + 1);
    // Anything still to show is asked for in full again.
    known.current = stale || (isBehind && !reorder) ? '' : next.version;
  });
  // The button that asked for them is gone by now, and the focus with it.
  useLayoutEffect(() => {
    if (!toRow.current || busy) return;
    const first = toRow.current === 'first';
    const key = toRow.current === 'first' ? list?.conversations[0]?.key : toRow.current.key;
    // The list draws its rows a moment after this. A check can change the list before then, and this runs again: the
    // request stays until the focus was looked at.
    const frame = requestAnimationFrame(() => {
      toRow.current = null;
      if (document.activeElement && document.activeElement !== document.body) return;
      const row = key && scroller.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
      // A row added at the end can be under the edge, so it scrolls into view.
      (row || searchBox.current)?.focus({ preventScroll: first });
    });
    return () => cancelAnimationFrame(frame);
  }, [list, busy]);

  /** Loads a conversation again after a change here. `stays` keeps the place, else it goes to what was added. */
  const reload = (key: string, stays: boolean) => setVersions((now) => ({ ...now, [key]: { id: (now[key]?.id ?? 0) + 1, stays } }));
  const changeDraft = (key: string, change: Partial<Draft>) => setDrafts((now) => ({ ...now, [key]: { ...NO_DRAFT, ...now[key], ...change } }));

  /** Sends a reply, or saves it as a draft or a note. It runs here, so changing conversation can't lose the answer or send twice. */
  const submit = async (conversation: Conversation, kind: Outcome | 'note'): Promise<string> => {
    const { key } = conversation;
    const draft = drafts[key];
    const typed = kind === 'note' && replyTabs ? draft?.note : draft?.text;
    if (!draft || !typed?.trim()) return '';
    if (kind !== 'note') return send(conversation, { text: draft.text, ...(draft.subject && { subject: draft.subject }) }, true, kind);
    return deliver(key, kind, () => client.addNote(key, typed), true);
  };
  const send = (conversation: Conversation, reply: ReplyRequest, typed: boolean, as: Outcome): Promise<string> => {
    // A quick reply is chosen before anything is attached, so it never takes files along.
    const files = reply.quickReply === undefined ? drafts[conversation.key]?.files : undefined;
    return deliver(conversation.key, as, async () => {
      if (as === 'draft') return (await client.saveDraft(conversation.key, reply, files)).url;
      update({ ...conversation, status: (await client.reply(conversation.key, reply, files)).status });
    }, typed);
  };
  const outcomes = {
    reply: { done: words.sent, unknown: words.sendUnknown },
    draft: { done: words.draftSaved, unknown: words.draftUnknown },
    note: { done: words.noteSaved, unknown: words.noAnswer },
  };
  /** Resolves to what went wrong, or "". `typed` empties the box it was typed in afterwards. */
  const deliver = async (key: string, kind: Outcome | 'note', save: () => Promise<unknown>, typed: boolean): Promise<string> => {
    if (sending.current.has(key)) return '';
    sending.current.add(key);
    changeDraft(key, { busy: kind, failed: undefined, problem: '', notice: '', link: '' });
    let problem = '';
    try {
      const link = await save();
      changeDraft(key, { ...(typed && (kind === 'note' && replyTabs ? { note: '' } : { text: '', subject: null })), ...(kind !== 'note' && { files: [] }), busy: undefined, notice: outcomes[kind].done, ...(typeof link === 'string' && { link }) });
      reload(key, false);
    } catch (error) {
      problem = reason(error, outcomes[kind].unknown);
      changeDraft(key, { busy: undefined, failed: kind, unknown: !(error instanceof RequestError && error.answered), problem });
    }
    sending.current.delete(key);
    return problem;
  };

  const write = () => {
    setNotice(null);
    setLabelsFor(null);
    setAsked(null);
    listScroll.current = scroller.current?.scrollTop ?? 0;
    setOpen(null);
    setWriting(true);
  };
  const stopWriting = () => {
    focusNext.current = 'button';
    setWriting(false);
  };
  /** Sends a new email. It runs here, like `submit`, and then opens the conversation, unless the owner is somewhere else by then. */
  const sendNew = async (email: NewEmailRequest): Promise<string> => {
    if (sendingNew.current) return '';
    sendingNew.current = true;
    setNewEmail((now) => ({ ...now, busy: true, problem: '' }));
    let problem = '';
    try {
      const { conversation } = await client.sendNew(email);
      setNewEmail(NO_EMAIL);
      const { writing: here, onTemplates: away } = shown.current;
      if (conversation) changeDraft(conversation.key, { notice: words.sent, problem: '', link: '' });
      if (here && !away && conversation) {
        focusNext.current = 'conversation';
        setWriting(false);
        setOpen(conversation);
      } else {
        setWriting(false);
        setNotice({ text: fill(words.newEmailSent, { name: email.to }) });
        if (conversation) reload(conversation.key, false);
      }
      setAttempt((n) => n + 1);
    } catch (error) {
      problem = reason(error, words.sendUnknown);
      setNewEmail((now) => ({ ...now, busy: false, problem }));
      if (!shown.current.writing || shown.current.onTemplates) setNotice({ text: `${words.newEmailNotSent} ${problem}`, failed: true });
    }
    sendingNew.current = false;
    return problem;
  };

  /** Moves a conversation to the trash, back, or deletes it. The other rows stay where they are. */
  const move = async (conversation: Conversation, to: Move) => {
    const { key } = conversation;
    let at: string | undefined;
    try {
      if (to === 'trash') ({ at } = await client.trash(key));
      else await (to === 'restore' ? client.restore(key) : client.remove(key));
    } catch (error) {
      // The conversation says so itself, unless the owner has moved on.
      if (openView.current !== viewOf(conversation)) setNotice({ text: reason(error) });
      throw error;
    }
    leave(conversation, to, at);
  };
  /** Takes a conversation that was moved off the screen, and says so. */
  const leave = (conversation: Conversation, to: Move, at?: string, trashed = words.trashed) => {
    const { key } = conversation;
    const view = viewOf(conversation);
    leftNarrow.current = isHidden(scroller.current?.closest('.gf-list-detail__list'));
    setList((now) => now && { ...now, conversations: now.conversations.filter((row) => viewOf(row) !== view) });
    setOpen((now) => (now && viewOf(now) === view ? null : now));
    say(fill(words.found, { count: shown.current.list?.conversations.filter((row) => viewOf(row) !== view).length ?? 0 }));
    setNotice(to === 'trash' ? { text: trashed, undo: { key, at } } : { text: to === 'restore' ? words.restored : words.deleted });
    refreshCounts();
  };
  const refreshCounts = () => {
    // Only the counts and the labels there are, so the list doesn't jump. A failure leaves the old ones until the next load.
    const [id, check] = [request.current, landed.current];
    client.list(query).then((next) => { if (id === request.current && check === landed.current) setList((now) => now && { ...now, counts: next.counts, labels: next.labels }); }, () => {});
  };
  const workOn = (key: string): LabelWork => labelNow.current[key] ?? NO_WORK;
  const setWork = (key: string, work: LabelWork) => {
    labelNow.current = { ...labelNow.current, [key]: work };
    setLabelWork(labelNow.current);
  };
  /** What failed and can still be done again, without what is being done now. */
  const stillFailed = (key: string, keep: (id: string) => boolean, making?: string): LabelWork['failed'] => {
    const { failed } = workOn(key);
    if (!failed) return undefined;
    const wanted = Object.fromEntries(Object.entries(failed.wanted).filter(([id]) => keep(id) && shown.current.list?.labels.some((one) => one.id === id)));
    const create = failed.create.filter((name) => name !== making);
    return Object.keys(wanted).length || create.length ? { ...failed, wanted, create } : undefined;
  };
  /** Like `submit`, label changes run here, so changing conversation can't lose one or what went wrong with it. */
  const label = (key: string, change: WantedLabels) => {
    setWork(key, { wanted: { ...workOn(key).wanted, ...change }, failed: stillFailed(key, (id) => !(id in change)) });
    void saveLabels(key);
  };
  /** One change at a time for each person. What is ticked meanwhile goes in the next one. */
  const saveLabels = async (key: string) => {
    if (labeling.current.has(key)) return;
    labeling.current.add(key);
    let error: unknown = null;
    while (!error && Object.keys(workOn(key).wanted).length) {
      const asked = workOn(key).wanted;
      const pick = (on: boolean) => Object.keys(asked).filter((id) => asked[id] === on);
      try {
        const { conversation } = await client.changeLabels(key, { add: pick(true), remove: pick(false) });
        if (conversation) update(conversation);
        setWork(key, { ...workOn(key), wanted: Object.fromEntries(Object.entries(workOn(key).wanted).filter(([id, on]) => asked[id] !== on)) });
      } catch (caught) {
        error = caught;
        labelsFailed(key, {}, reason(caught), workOn(key).wanted);
      }
    }
    labeling.current.delete(key);
    const isOpen = openView.current === `open:${key}`;
    // Loads it again, so an answer from before the change can't put the old labels back.
    if (isOpen) setArrivals((count) => count + 1);
    if (!error) return;
    // Part of it may have worked in the mailbox. The site found out, so this shows what it holds now.
    refreshCounts();
    if (!isOpen) client.detail(key).then(({ conversation }) => { if (!labeling.current.has(key)) update(conversation); }, () => {});
  };
  /** `wanted` is what still goes on, `again` and `create` what failed. It joins what failed before, so Try again does it all. */
  const labelsFailed = (key: string, wanted: WantedLabels, text: string, again: WantedLabels, create: readonly string[] = []) => {
    const before = workOn(key).failed;
    setWork(key, { wanted, failed: { text, wanted: { ...before?.wanted, ...again }, create: [...new Set([...(before?.create ?? []), ...create])] } });
    if (openView.current === `open:${key}`) return;
    const name = shown.current.list?.conversations.find((row) => row.key === key)?.name;
    // The row says it too, so this never takes an Undo away.
    setNotice((now) => (now?.undo ? now : { text: name ? `${name}: ${text}` : text }));
  };
  const addLabel = (made: MailLabel): MailLabel => {
    setList((now) => now && { ...now, labels: [...now.labels.filter(({ id }) => id !== made.id), made].sort((a, b) => a.name.localeCompare(b.name, 'en')) });
    return made;
  };
  const createLabel = async (key: string, name: string): Promise<boolean> => {
    setWork(key, { ...workOn(key), failed: stillFailed(key, () => true, name) });
    try {
      const { label: made } = await client.createLabel(name);
      addLabel(made);
      label(key, { [made.id]: true });
      return true;
    } catch (error) {
      labelsFailed(key, workOn(key).wanted, reason(error), {}, [name]);
      return false;
    }
  };
  /** Does everything that failed again, without labels that are gone by now. */
  const retryLabels = async (key: string) => {
    const again = stillFailed(key, () => true);
    setWork(key, { wanted: workOn(key).wanted });
    if (!again) return;
    label(key, again.wanted);
    for (const name of again.create) await createLabel(key, name);
  };
  /** Moves one message to the trash or back. Like `submit`, it runs here, so changing conversation can't lose the answer or do it twice. */
  const moveMessage = async (conversation: Conversation, id: string, to: 'trash' | 'restore' | 'undo', emailed: boolean) => {
    const { key } = conversation;
    const view = viewOf(conversation);
    if (moving.current.has(view)) return;
    moving.current.add(view);
    const tell = (next: MessageMove) => setMoves((now) => ({ ...now, [view]: next }));
    setMoves((now) => ({ ...now, [view]: { ...(to === 'undo' && now[view]), busy: id } }));
    try {
      let left: Conversation | null;
      let at: string | undefined;
      if (to === 'trash') ({ conversation: left, at } = await client.trashMessage(key, id));
      else {
        const back = await client.restoreMessage(key, id);
        left = to === 'undo' ? back.conversation : back.trashed;
      }
      if (left) {
        // What came back was there before, so it is not news.
        if (to === 'undo') announced.current.set(key, mark(left));
        update(left);
        tell(to === 'trash' ? { text: emailed ? words.emailTrashed : words.messageTrashed, gone: id, undo: id } : { text: words.restored, ...(to === 'restore' && { gone: id }) });
        reload(key, true);
        refreshCounts();
      } else {
        tell(NO_MOVE);
        leave(conversation, to === 'trash' ? 'trash' : 'restore', at, emailed ? words.emailTrashed : undefined);
      }
    } catch (error) {
      const text = reason(error);
      tell({ text, failed: true, ...(to === 'undo' && { undo: id }) });
      if (openView.current !== view) setNotice({ text });
      // It may be gone already, for example from another tab.
      if (error instanceof RequestError && error.answered) reload(key, true);
    }
    moving.current.delete(view);
  };
  /** `closes` says whether the conversation open by then is one this changed. */
  const fromNotice = async (action: () => Promise<unknown>, text: string, closes: (row: Conversation) => boolean) => {
    setNoticeBusy(true);
    try {
      await action();
      setOpen((now) => (now && closes(now) ? null : now));
      setNotice({ text });
      setAttempt((n) => n + 1);
    } catch (error) {
      setNotice((now) => ({ ...now, text: reason(error) }));
    }
    setNoticeBusy(false);
  };
  useEffect(() => {
    const here = new Set(list?.conversations.map((row) => row.key));
    setSelected((now) => ([...now].every((key) => here.has(key)) ? now : new Set([...now].filter((key) => here.has(key)))));
  }, [list]);

  const rowOf = (key: string): Conversation | undefined => shown.current.list?.conversations.find((row) => row.key === key);
  /** Changes several conversations in one go. `picked` when they are the selected ones. */
  const changeMany = (targets: Conversation[], change: BatchChange, picked: boolean) => {
    const kind = Object.keys(change)[0]!;
    // The same thing asked twice before the first answer is done once.
    const waiting = targets.filter(({ key }) => !batching.current.has(`${kind}:${key}`));
    if (!waiting.length) return;
    for (const { key } of waiting) batching.current.add(`${kind}:${key}`);
    setBatchBusy(true);
    batches.current = batches.current.then(async () => {
      const outcome = await inParts(waiting, ({ key }) => key, (part) => client.batch(part.map(({ key }) => key), change));
      for (const { key } of waiting) batching.current.delete(`${kind}:${key}`);
      const { done, failed, unknown, undo } = outcome;
      const names = Object.fromEntries(waiting.map(({ key, name }) => [key, name]));
      const now = shown.current;
      if ('trash' in change) leaveMany(new Set(done));
      else {
        for (const target of waiting) {
          if (!done.includes(target.key)) continue;
          const row = rowOf(target.key) ?? target;
          if ('status' in change) update({ ...row, status: change.status, newCount: 0, waitingSince: null });
          else update({ ...row, labels: [...new Set([...row.labels.filter((id) => !change.labels.remove.includes(id)), ...change.labels.add])].sort() });
        }
        refreshCounts();
        if (now.open?.deletedAt === null && [...done, ...failed.map(({ key }) => key)].includes(now.open.key)) setArrivals((n) => n + 1);
      }
      // What failed stays selected, so it can be tried again. After a label change everyone does: there may be more to do with them.
      if (picked && !('labels' in change)) setSelected((keys) => new Set([...keys].filter((key) => !done.includes(key))));
      const text = tellBatch(outcome, 'trash' in change ? words.trashedMany : 'status' in change ? words.closedMany : words.labeledMany, (key) => names[key] ?? key, words);
      setNotice({ text, said: true, ...(done.length < waiting.length && { failed: true }), ...(undo.length > 0 && { batch: { undo, names } }) });
      say(text);
      // Nobody knows what happened to these, so the list is asked for again.
      if (unknown.length) setAttempt((n) => n + 1);
      if (!batching.current.size) setBatchBusy(false);
    });
  };
  /** Takes conversations that went to the trash off the screen. */
  const leaveMany = (keys: ReadonlySet<string>) => {
    if (!keys.size) return;
    const rows = shown.current.list?.conversations ?? [];
    const at = rows.findIndex(({ key }) => key === rowKeyOf(document.activeElement));
    if (at >= 0 && keys.has(rows[at]!.key)) nextRow.current = [...rows.slice(at + 1), ...rows.slice(0, at).reverse()].find(({ key }) => !keys.has(key))?.key ?? null;
    leftNarrow.current = isHidden(scroller.current?.closest('.gf-list-detail__list'));
    setList((now) => now && { ...now, conversations: now.conversations.filter(({ key }) => !keys.has(key)) });
    setOpen((now) => (now && now.deletedAt === null && keys.has(now.key) ? null : now));
    refreshCounts();
  };
  const undoMany = async ({ undo, names }: { undo: BatchUndo[]; names: Readonly<Record<string, string>> }) => {
    setNoticeBusy(true);
    const outcome = await inParts(undo, ({ key }) => key, (part) => client.undoBatch(part));
    const left = undo.filter(({ key }) => !outcome.done.includes(key));
    const text = left.length ? tellBatch(outcome, words.undone, (key) => names[key] ?? key, words) : words.undone;
    setNotice({ text, ...(left.length > 0 && { failed: true, batch: { undo: left, names } }) });
    setNoticeBusy(false);
    setAttempt((n) => n + 1);
    setArrivals((n) => n + 1);
  };

  const rowKeyOf = (el: Element | null): string | null => (el && scroller.current?.contains(el) ? el.closest('[data-key]')?.getAttribute('data-key') ?? null : null);
  const focusRow = (key: string) => scroller.current?.querySelector<HTMLElement>(`[role="row"][data-key="${CSS.escape(key)}"]`)?.focus();
  const listHidden = () => isHidden(scroller.current?.closest('.gf-list-detail__list'));
  const closeHelp = () => {
    setHelping(false);
    const from = helpFrom.current;
    (from?.isConnected && from !== document.body ? from : helpButton.current)?.focus();
  };
  const toggleHelp = () => {
    if (helping) return closeHelp();
    helpFrom.current = document.activeElement as HTMLElement | null;
    setHelping(true);
  };
  const closeLabels = () => {
    const from = labelsFor?.from;
    setLabelsFor(null);
    (from?.isConnected ? from : labelsButton.current ?? searchBox.current)?.focus();
  };
  const press = (key: ShortcutKey) => {
    const now = shown.current;
    if (key === '?') return toggleHelp();
    if (now.onTemplates || now.problem || !now.list) return;
    const rows = now.list.conversations;
    const focused = rowKeyOf(document.activeElement);
    if (key === 'j' || key === 'k') {
      const at = rows.findIndex((row) => row.key === (focused ?? now.open?.key));
      const next = rows[at < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, at + (key === 'j' ? 1 : -1)))];
      if (!next) return;
      if (listHidden()) show(next.key);
      else focusRow(next.key);
      return;
    }
    // Reading the list of shortcuts, or in the trash, the others do nothing.
    if (inTrash || document.activeElement?.closest('.msgr-help')) return;
    const row = rows.find((one) => one.key === focused);
    const open = now.open?.deletedAt === null ? now.open : null;
    if (key === 'x') {
      const one = row ?? rows.find((other) => other.key === open?.key);
      if (one && !listHidden()) setSelected((keys) => new Set(keys.has(one.key) ? [...keys].filter((other) => other !== one.key) : [...keys, one.key]));
      return;
    }
    if (key === 'r') {
      const one = row ?? open;
      if (!one) return;
      if (one.key !== open?.key) show(one.key);
      setAsked({ view: viewOf(one), what: 'reply' });
      return;
    }
    // Everyone selected, else the row with the focus, else the open conversation. While the list is hidden its selection is too.
    const isPicked = picked.length > 0 && !listHidden();
    const targets = isPicked ? picked : row ? [row] : open ? [open] : [];
    if (!targets.length) return;
    if (key === 'e') changeMany(targets, { status: 'closed' }, isPicked);
    if (key === '#' && now.list.features.trash) changeMany(targets, { trash: true }, isPicked);
    if (key === 'l' && now.list.features.labels) {
      if (isPicked || row) setLabelsFor({ key: isPicked ? null : row!.key, from: document.activeElement as HTMLElement | null });
      else setAsked({ view: viewOf(targets[0]!), what: 'labels' });
    }
  };
  useShortcuts(shortcutsOn && list?.features.batch === true, accessRoot, press);

  // What had the focus is gone, so the focus goes to what happened, and Undo when there is one. Someone already doing something else keeps theirs.
  useLayoutEffect(() => {
    const at = document.activeElement;
    const next = nextRow.current;
    nextRow.current = null;
    // Someone going through the list by keyboard goes on from the next row. The list draws its rows a moment after this.
    if (next !== null) {
      const frame = requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) focusRow(next); });
      return () => cancelAnimationFrame(frame);
    }
    if (notice && (!at || at === document.body || at.closest('.msgr-trashbar'))) (noticeBox.current?.querySelector<HTMLElement>('button') ?? noticeBox.current)?.focus();
  }, [notice]);

  const changeView = (view: View | 'templates') => {
    // What arrived while the templates were open hasn't been seen yet.
    if (!onTemplates) setNotice(null);
    setOnTemplates(view === 'templates');
    if (view === 'templates') return;
    // The same person can have one conversation in the trash and another outside it.
    if ((view === 'trash') !== inTrash) { setOpen(null); setWriting(false); }
    if (view === query.status) return;
    // Someone in the trash can have the same key as outside it.
    setSelected(new Set());
    setLabelsFor(null);
    setQuery((now) => ({ ...now, status: view }));
  };

  const show = (key: string) => {
    const row = list?.conversations.find((item) => item.key === key);
    if (!row || row.key === open?.key) return;
    setLabelsFor(null);
    setAsked(null);
    listScroll.current = scroller.current?.scrollTop ?? 0;
    setNotice(null);
    setWriting(false);
    if (!moving.current.has(viewOf(row))) setMoves((now) => ({ ...now, [viewOf(row)]: NO_MOVE }));
    setOpen(row);
  };
  const back = () => {
    returnTo.current = open?.key ?? null;
    setOpen(null);
  };
  // When only one pane fits, focus follows the owner into the conversation, then back to the row they left.
  useLayoutEffect(() => {
    if (open) {
      if (focusNext.current === 'conversation' || isHidden(scroller.current?.closest('.gf-list-detail__list'))) heading.current?.focus();
      focusNext.current = null;
      return;
    }
    if (leftNarrow.current && scroller.current) scroller.current.scrollTop = listScroll.current;
    leftNarrow.current = false;
    if (returnTo.current === null) return;
    if (scroller.current) scroller.current.scrollTop = listScroll.current;
    const row = scroller.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(returnTo.current)}"]`);
    (row ?? searchBox.current)?.focus({ preventScroll: Boolean(row) });
    returnTo.current = null;
  }, [open?.key]);

  useLayoutEffect(() => {
    if (writing || focusNext.current !== 'button') return;
    focusNext.current = null;
    if (scroller.current) scroller.current.scrollTop = listScroll.current;
    (newButton.current ?? searchBox.current)?.focus();
  }, [writing]);

  // The notice went away under the focus, so the focus goes back to where the owner was.
  useLayoutEffect(() => {
    if (!leftNotice.current) return;
    leftNotice.current = false;
    const root = accessRoot.current;
    for (const place of [beforeNotice.current, heading.current, searchBox.current, root?.querySelector<HTMLElement>('.msgr-title'), root?.querySelector<HTMLElement>('.msgr-view[aria-pressed="true"]')]) {
      if (!place?.isConnected) continue;
      place.focus();
      if (document.activeElement === place) return;
    }
  }, [access]);
  /** Whether a reload would lose something typed: a reply, a template, or a field that is open now. */
  const hasUnsent = (): boolean => templates.unsaved || hasWords(newEmail) || Object.values(drafts).some((draft) => draft.text.trim() || draft.note?.trim() || draft.subject !== null || draft.files.length > 0)
    || !onTemplates && [...(accessRoot.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.gf-list-detail__detail :is(input, textarea)') ?? [])].some((field) => field.value.trim());

  const backButton = (onBack: () => void) => (
    <IconButton icon="back" label={words.back} onPress={onBack} />
  );
  const templates = useTemplates({ client, active: onTemplates, access, returns, words, reason, backButton });

  const rows = list?.conversations ?? [];
  const canWrite = list?.features.newEmails === true && list.emailConnected && !inTrash;
  const canBatch = list?.features.batch === true && !inTrash && !problem && rows.length > 0;
  const picked = canBatch ? rows.filter((row) => selected.has(row.key)) : [];
  const labeled = canBatch && labelsFor ? (labelsFor.key === null ? picked : rows.filter((row) => row.key === labelsFor.key)) : [];
  const filtered = Object.entries(query).some(([name, value]) => name !== 'sort' && value !== '' && value !== 'trash');
  // Everyone it was for has left the list, so it doesn't come back with them.
  useEffect(() => { if (labelsFor && !labeled.length) setLabelsFor(null); }, [labelsFor, labeled.length]);
  let body: ReactNode;
  if (problem && access !== 'ok') {
    // The notice above says why, and the list comes back by itself.
    body = null;
  } else if (problem && problemAt !== returns) {
    body = <Loading words={words} />;
  } else if (problem) {
    body = <Failed title={words.loadFailed} problem={problem} busy={busy} words={words} onRetry={() => { toRow.current = 'first'; setAttempt((n) => n + 1); }} />;
  } else if (!list) {
    body = <Loading words={words} />;
  } else if (!rows.length) {
    body = (
      <div className="msgr-state">
        <p>{filtered ? words.noMatch : inTrash ? words.trashEmpty : words.empty}</p>
        {filtered && <Button variant="outline" onPress={() => { setQuery({ ...NO_FILTERS, status: inTrash ? 'trash' : '' }); searchBox.current?.focus(); }}>{words.clear}</Button>}
      </div>
    );
  } else {
    body = (
      <>
        {behind?.news && (
          <div className="msgr-fresh msgr-fresh--top">
            <Button onPress={() => { toRow.current = 'first'; setAttempt((n) => n + 1); }}>{words.newMessages}</Button>
          </div>
        )}
        <Rows rows={rows} openKey={open?.key ?? null} drafts={drafts} labelWork={labelWork} nextActions={list.features.nextActions} labels={list.labels} words={words} channelNames={channelNames} locale={locale} onOpen={show} selected={canBatch ? selected : null} onSelect={setSelected} typeAhead={!(list.features.batch && shortcutsOn)} />
        {(list.nextCursor || list.truncated) && (
          <div className="msgr-more">
            {moreProblem && <p className="gf-error" role="alert">{moreProblem}</p>}
            {list.nextCursor ? <Button variant="outline" loading={busy} onPress={() => void more()}>{words.more}</Button> : <p className="gf-hint">{words.truncated}</p>}
          </div>
        )}
      </>
    );
  }

  return (
    <>
    {/* Outside both panes, because one of them can be hidden. */}
    <p className="gf-visually-hidden" role="status" data-msgr-said>{!busy && !problem && <span key={said.id}>{said.text}</span>}</p>
    {/* data-gf-portal: tooltips open inside the messenger, so they keep a theme the site gives it. */}
    <div {...rest} ref={accessRoot} data-gf-portal="" data-phone-icons={phoneIcons || undefined} className={className ? `msgr ${className}` : 'msgr'}>
    {/* Above both panes, so it also shows where only one fits. */}
    {access !== 'ok' && (
      <div className="gf-alert gf-alert--warn msgr-access" ref={accessBox} onFocus={(event) => { if (event.relatedTarget instanceof HTMLElement && !event.currentTarget.contains(event.relatedTarget)) beforeNotice.current = event.relatedTarget; }}>
        <span role="alert">{access === 'refused' ? words.refused : words.signedOut}</span>
        {access === 'signed-out' && (signInHref
          ? <a href={signInHref} target="_blank" rel="noopener noreferrer">{words.signIn}</a>
          : <Confirm label={words.reload} question={words.reloadQuestion} action={words.reload} needed={hasUnsent} words={words} onConfirm={() => window.location.reload()} />)}
      </div>
    )}
    {helping && list?.features.batch && <ShortcutHelp on={shortcutsOn} features={list.features} words={words} onSwitch={setShortcutsOn} onClose={closeHelp} />}
    <ListDetailLayout
      className="msgr-panes"
      title={title}
      listLabel={words.list}
      detailLabel={words.conversation}
      showDetail={onTemplates ? templates.open : writing || open !== null}
      list={(
        <div className="msgr-list">
          <Views view={onTemplates ? 'templates' : query.status} counts={list?.counts} features={list?.features} words={words} onChange={changeView} />
          {onTemplates ? templates.list : (
          <div className="msgr-inbox">
            {list?.emailConnected === false && (
              <div className="gf-alert gf-alert--warn msgr-connect" role="status">
                <span>{words.notConnected}</span>
                {connectHref && <a href={connectHref}>{words.connect}</a>}
              </div>
            )}
            {canWrite && (
              <div className="msgr-new">
                <Button ref={newButton} onPress={write}>{words.newEmail}</Button>
              </div>
            )}
            <Filters query={query} topics={list?.topics ?? []} channels={list?.channels ?? []} labels={list?.labels ?? NO_LABELS} channelNames={channelNames} words={words} searchBox={searchBox} onChange={(change) => setQuery((now) => ({ ...now, ...change }))} />
            {notice && (
              <div className="msgr-notice" role={notice.said ? undefined : 'status'} ref={noticeBox} tabIndex={-1} data-failed={notice.failed || undefined}>
                <span>{notice.text}</span>
                {notice.batch && <Button variant="ghost" className="msgr-quiet" loading={noticeBusy} onPress={() => void undoMany(notice.batch!)}>{words.undo}</Button>}
                {notice.undo !== undefined && <Button variant="ghost" className="msgr-quiet" loading={noticeBusy} onPress={() => { const { key, at } = notice.undo!; void fromNotice(() => client.restore(key, at), words.restored, (row) => row.key === key); }}>{words.undo}</Button>}
              </div>
            )}
            {inTrash && list && rows.length > 0 && !problem && (
              <div className="msgr-trashbar">
                <span className="gf-hint">{fill(words.keptFor, { count: list.trashDays })}</span>
                <Confirm label={words.emptyTrash} question={words.deleteQuestion} action={words.remove} busy={noticeBusy} words={words} onConfirm={() => void fromNotice(() => client.emptyTrash(), words.deleted, (row) => row.deletedAt !== null)} />
              </div>
            )}
            {canBatch && (
              <BatchBar
                total={rows.length}
                count={picked.length}
                busy={batchBusy}
                features={list!.features}
                words={words}
                onAll={(on) => setSelected(new Set(on ? rows.map(({ key }) => key) : []))}
                labelsOpen={labelsFor?.key === null}
                labelButton={labelsButton}
                onLabels={() => (labelsFor ? closeLabels() : setLabelsFor({ key: null, from: labelsButton.current }))}
                onClose={() => changeMany(picked, { status: 'closed' }, true)}
                onTrash={() => changeMany(picked, { trash: true }, true)}
                helpOpen={helping}
                helpButton={helpButton}
                onHelp={toggleHelp}
              />
            )}
            {labeled.length > 0 && (
              <BatchLabels
                key={labelsFor!.key ?? ''}
                id={batchLabelsId}
                rows={labeled}
                labels={list!.labels}
                words={words}
                reason={reason}
                onCreate={async (name) => addLabel((await client.createLabel(name)).label)}
                onApply={(change) => {
                  closeLabels();
                  if (change.add.length || change.remove.length) changeMany(labeled, { labels: change }, labelsFor!.key === null);
                }}
                onClose={closeLabels}
              />
            )}
            <div className="msgr-scroll" ref={scroller} aria-busy={busy}>{body}</div>
          </div>
          )}
        </div>
      )}
      detail={onTemplates ? templates.detail : writing ? (
        <NewEmail
          draft={newEmail}
          client={client}
          templates={list?.features.templates === true}
          words={words}
          heading={heading}
          back={backButton(stopWriting)}
          reason={reason}
          onDraft={(change) => setNewEmail((now) => ({ ...now, ...change }))}
          onSend={sendNew}
          onDiscard={() => { setNewEmail(NO_EMAIL); stopWriting(); }}
        />
      ) : open ? (
        <ConversationView
          key={viewOf(open)}
          conversation={open}
          trashed={open.deletedAt !== null}
          client={client}
          version={versions[open.key]?.id ?? 0}
          stays={versions[open.key]?.stays ?? false}
          arrivals={arrivals}
          draft={drafts[open.key] ?? NO_DRAFT}
          labels={list?.features.labels ? list.labels : null}
          labelWork={labelWork[open.key] ?? NO_WORK}
          onLabel={(id, on) => label(open.key, { [id]: on })}
          onCreateLabel={(name) => createLabel(open.key, name)}
          onRetryLabels={() => void retryLabels(open.key)}
          onDropLabels={() => setWork(open.key, { wanted: workOn(open.key).wanted })}
          links={links}
          replyTabs={replyTabs}
          words={words}
          channelNames={channelNames}
          locale={locale}
          heading={heading}
          back={backButton(back)}
          reason={reason}
          onDraft={(change) => changeDraft(open.key, change)}
          onSubmit={(kind) => void submit(open, kind)}
          onSend={(reply, source, as) => send(open, reply, source === 'typed', as)}
          onMove={(to) => move(open, to)}
          message={moves[viewOf(open)] ?? NO_MOVE}
          onMoveMessage={(id, to, emailed) => void moveMessage(open, id, to, emailed)}
          asked={asked?.view === viewOf(open) ? asked.what : null}
          onAsked={() => setAsked(null)}
          onLoaded={loaded}
          onNews={announce}
        />
      ) : (
        <p className="msgr-state">{rows.length > 0 && !problem ? words.choose : ''}</p>
      )}
    />
    </div>
    </>
  );
}
