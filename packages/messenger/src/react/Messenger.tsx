'use client';
// The messenger's screens (GemsForge/ui#207, #208). Contract: stories/Messenger.screen.json. Built from @gemsforge/ui parts
// inside its ListDetailLayout: the list stays on the left and the open conversation is on the right, or one at a time
// when there isn't room for both. Styled by ../../styles.css, through @gemsforge/tokens only.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Button, ListDetailLayout } from '@gemsforge/ui';
import type { Conversation, ConversationList, ReplyRequest, Status } from '../types.js';
import { NO_FILTERS, RequestError, createClient, type ListQuery, type View } from './client.js';
import { ConversationView, type Draft, type MessageMove, type Move, type Outcome } from './ConversationView.js';
import { Filters, Views } from './Filters.js';
import { Confirm, Failed, IconButton, Loading } from './parts.js';
import { Rows } from './Rows.js';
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
  /** Language for dates and times, for example "en-GB". Defaults to the browser's. */
  locale?: string;
  /** Replaces the browser's fetch, for demos and tests. */
  fetch?: typeof fetch;
}

const SEARCH_DELAY = 250;
const NO_DRAFT: Draft = { text: '', subject: null };
const NO_MOVE: MessageMove = {};
/** The same person can have one conversation in the trash and another outside it. */
const viewOf = ({ key, deletedAt }: Conversation): string => `${deletedAt === null ? 'open' : 'trash'}:${key}`;
/** True when the layout is hiding this pane because there is only room for the other one. */
const isHidden = (pane: Element | null | undefined): boolean => Boolean(pane && getComputedStyle(pane).display === 'none');

/** The list, search, filters and open conversation for one site. */
export function Messenger({ basePath = '/api/messenger', title, words: ownWords, channelNames = {}, connectHref, locale, fetch: ownFetch, className, ...rest }: MessengerProps) {
  const words = useMemo(() => withDefaults(ownWords), [ownWords]);
  const fetchRef = useRef(ownFetch);
  fetchRef.current = ownFetch;
  const client = useMemo(() => createClient(basePath, (...args) => (fetchRef.current ?? fetch)(...args)), [basePath]);
  const reason = (error: unknown, unanswered = words.noAnswer): string => (error instanceof RequestError && error.answered ? error.message : unanswered);

  const [query, setQuery] = useState<ListQuery>(NO_FILTERS);
  const [list, setList] = useState<ConversationList | null>(null);
  const [busy, setBusy] = useState(true);
  const [problem, setProblem] = useState('');
  const [moreProblem, setMoreProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const inTrash = query.status === 'trash';
  const [open, setOpen] = useState<Conversation | null>(null);
  /** True while the templates are shown instead of the conversations. */
  const [onTemplates, setOnTemplates] = useState(false);
  /** What just happened to a conversation that left the list. `undo` brings back just that. */
  const [notice, setNotice] = useState<{ text: string; undo?: { key: string; at: string | undefined } } | null>(null);
  const [noticeBusy, setNoticeBusy] = useState(false);
  /** What is typed for each person, kept while the owner reads other conversations. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  /** Goes up when a conversation changed here, so an open one loads again. */
  const [versions, setVersions] = useState<Readonly<Record<string, number>>>({});

  /** What happened to one message, by conversation. */
  const [moves, setMoves] = useState<Readonly<Record<string, MessageMove>>>({});
  const moving = useRef(new Set<string>());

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

  useEffect(() => {
    const id = ++request.current;
    setBusy(true);
    const timer = setTimeout(async () => {
      searched.current = query.q;
      try {
        const next = await client.list(query);
        if (id !== request.current) return;
        counted.current = new Map(next.conversations.map((row) => [row.key, row.status]));
        setList(next);
        setProblem('');
        setMoreProblem('');
        if (scroller.current) scroller.current.scrollTop = 0;
      } catch (error) {
        if (id === request.current) setProblem(reason(error));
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

  const changeDraft = (key: string, change: Partial<Draft>) => setDrafts((now) => ({ ...now, [key]: { ...NO_DRAFT, ...now[key], ...change } }));

  /** Sends a reply, or saves it as a draft or a note. It runs here, so changing conversation can't lose the answer or send twice. */
  const submit = async (conversation: Conversation, kind: Outcome | 'note'): Promise<string> => {
    const { key } = conversation;
    const draft = drafts[key];
    if (!draft?.text.trim()) return '';
    if (kind !== 'note') return send(conversation, { text: draft.text, ...(draft.subject && { subject: draft.subject }) }, true, kind);
    return deliver(key, kind, () => client.addNote(key, draft.text), true);
  };
  const send = (conversation: Conversation, reply: ReplyRequest, typed: boolean, as: Outcome): Promise<string> =>
    deliver(conversation.key, as, async () => {
      if (as === 'draft') return (await client.saveDraft(conversation.key, reply)).url;
      update({ ...conversation, status: (await client.reply(conversation.key, reply)).status });
    }, typed);
  const outcomes = {
    reply: { done: words.sent, unknown: words.sendUnknown },
    draft: { done: words.draftSaved, unknown: words.draftUnknown },
    note: { done: words.noteSaved, unknown: words.noAnswer },
  };
  /** Resolves to what went wrong, or "". `typed` empties the reply box afterwards. */
  const deliver = async (key: string, kind: Outcome | 'note', save: () => Promise<unknown>, typed: boolean): Promise<string> => {
    if (sending.current.has(key)) return '';
    sending.current.add(key);
    changeDraft(key, { busy: kind, failed: undefined, problem: '', notice: '', link: '' });
    let problem = '';
    try {
      const link = await save();
      changeDraft(key, { ...(typed && NO_DRAFT), busy: undefined, notice: outcomes[kind].done, ...(typeof link === 'string' && { link }) });
      setVersions((now) => ({ ...now, [key]: (now[key] ?? 0) + 1 }));
    } catch (error) {
      problem = reason(error, outcomes[kind].unknown);
      changeDraft(key, { busy: undefined, failed: kind, unknown: !(error instanceof RequestError && error.answered), problem });
    }
    sending.current.delete(key);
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
    setNotice(to === 'trash' ? { text: trashed, undo: { key, at } } : { text: to === 'restore' ? words.restored : words.deleted });
    refreshCounts();
  };
  const refreshCounts = () => {
    // Only the counts, so the list doesn't jump. A failure leaves the old ones until the next load.
    const id = request.current;
    client.list(query).then((next) => { if (id === request.current) setList((now) => now && { ...now, counts: next.counts }); }, () => {});
  };
  /** Moves one message to the trash or back. Like `submit`, it runs here, so changing conversation can't lose the answer or do it twice. */
  const moveMessage = async (conversation: Conversation, id: string, to: 'trash' | 'restore' | 'undo', emailed: boolean) => {
    const { key } = conversation;
    const view = viewOf(conversation);
    if (moving.current.has(view)) return;
    moving.current.add(view);
    const tell = (next: MessageMove) => setMoves((now) => ({ ...now, [view]: next }));
    setMoves((now) => ({ ...now, [view]: { ...(to === 'undo' && now[view]), busy: id } }));
    const reload = () => setVersions((now) => ({ ...now, [key]: (now[key] ?? 0) + 1 }));
    try {
      let left: Conversation | null;
      let at: string | undefined;
      if (to === 'trash') ({ conversation: left, at } = await client.trashMessage(key, id));
      else {
        const back = await client.restoreMessage(key, id);
        left = to === 'undo' ? back.conversation : back.trashed;
      }
      if (left) {
        update(left);
        tell(to === 'trash' ? { text: emailed ? words.emailTrashed : words.messageTrashed, gone: id, undo: id } : { text: words.restored, ...(to === 'restore' && { gone: id }) });
        reload();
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
      if (error instanceof RequestError && error.answered) reload();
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
  // What had the focus is gone, so the focus goes to what happened, and Undo when there is one. Someone already doing something else keeps theirs.
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (notice && (!at || at === document.body || at.closest('.msgr-trashbar'))) (noticeBox.current?.querySelector<HTMLElement>('button') ?? noticeBox.current)?.focus();
  }, [notice]);

  const changeView = (view: View | 'templates') => {
    // What arrived while the templates were open hasn't been seen yet.
    if (!onTemplates) setNotice(null);
    setOnTemplates(view === 'templates');
    if (view === 'templates') return;
    // The same person can have one conversation in the trash and another outside it.
    if ((view === 'trash') !== inTrash) setOpen(null);
    if (view !== query.status) setQuery((now) => ({ ...now, status: view }));
  };

  const show = (key: string) => {
    const row = list?.conversations.find((item) => item.key === key);
    if (!row || row.key === open?.key) return;
    listScroll.current = scroller.current?.scrollTop ?? 0;
    setNotice(null);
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
      if (isHidden(scroller.current?.closest('.gf-list-detail__list'))) heading.current?.focus();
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

  const backButton = (onBack: () => void) => (
    <IconButton icon="back" label={words.back} onPress={onBack} />
  );
  const templates = useTemplates({ client, active: onTemplates, words, reason, backButton });

  const rows = list?.conversations ?? [];
  const filtered = Object.entries(query).some(([name, value]) => name !== 'sort' && value !== '' && value !== 'trash');
  let body: ReactNode;
  if (problem) {
    body = <Failed title={words.loadFailed} problem={problem} busy={busy} words={words} onRetry={() => setAttempt((n) => n + 1)} />;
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
        <Rows rows={rows} openKey={open?.key ?? null} drafts={drafts} nextActions={list.features.nextActions} words={words} channelNames={channelNames} locale={locale} onOpen={show} />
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
    <ListDetailLayout
      {...rest}
      // Tooltips open inside the messenger, so they keep a theme the site gives it.
      data-gf-portal=""
      className={className ? `msgr ${className}` : 'msgr'}
      title={title}
      listLabel={words.list}
      detailLabel={words.conversation}
      showDetail={onTemplates ? templates.open : open !== null}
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
            <Filters query={query} topics={list?.topics ?? []} channels={list?.channels ?? []} channelNames={channelNames} words={words} searchBox={searchBox} onChange={(change) => setQuery((now) => ({ ...now, ...change }))} />
            {notice && (
              <div className="msgr-notice" role="status" ref={noticeBox} tabIndex={-1}>
                <span>{notice.text}</span>
                {notice.undo !== undefined && <Button variant="ghost" className="msgr-quiet" loading={noticeBusy} onPress={() => { const { key, at } = notice.undo!; void fromNotice(() => client.restore(key, at), words.restored, (row) => row.key === key); }}>{words.undo}</Button>}
              </div>
            )}
            {inTrash && list && rows.length > 0 && !problem && (
              <div className="msgr-trashbar">
                <span className="gf-hint">{fill(words.keptFor, { count: list.trashDays })}</span>
                <Confirm label={words.emptyTrash} question={words.deleteQuestion} action={words.remove} busy={noticeBusy} words={words} onConfirm={() => void fromNotice(() => client.emptyTrash(), words.deleted, (row) => row.deletedAt !== null)} />
              </div>
            )}
            <div className="msgr-scroll" ref={scroller} aria-busy={busy}>{body}</div>
            <p className="gf-visually-hidden" role="status">{list && !busy && !problem ? fill(words.found, { count: rows.length }) : ''}</p>
          </div>
          )}
        </div>
      )}
      detail={onTemplates ? templates.detail : open ? (
        <ConversationView
          key={viewOf(open)}
          conversation={open}
          trashed={open.deletedAt !== null}
          client={client}
          version={versions[open.key] ?? 0}
          draft={drafts[open.key] ?? NO_DRAFT}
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
          onLoaded={update}
        />
      ) : (
        <p className="msgr-state">{rows.length > 0 && !problem ? words.choose : ''}</p>
      )}
    />
  );
}
