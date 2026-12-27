'use client';
// The messenger's screens (GemsForge/ui#207). Contract: stories/Messenger.screen.json. Built from @gemsforge/ui parts
// inside its ListDetailLayout: the list stays on the left and the open conversation is on the right, or one at a time
// when there isn't room for both. Styled by ../../styles.css, through @gemsforge/tokens only.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Button, ListDetailLayout } from '@gemsforge/ui';
import type { Conversation, ConversationList, Status } from '../types.js';
import { NO_FILTERS, RequestError, createClient, type ListQuery } from './client.js';
import { ConversationView, type Draft } from './ConversationView.js';
import { Filters, Views } from './Filters.js';
import { Rows } from './Rows.js';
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
  const [open, setOpen] = useState<Conversation | null>(null);
  /** What is typed for each person, kept while the owner reads other conversations. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  /** Goes up when a conversation changed here, so an open one loads again. */
  const [versions, setVersions] = useState<Readonly<Record<string, number>>>({});

  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const listScroll = useRef(0);
  const returnTo = useRef<string | null>(null);
  const request = useRef(0);
  const searched = useRef(query.q);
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
    const before = counted.current.get(next.key);
    counted.current.set(next.key, next.status);
    setList((now) => now && {
      ...now,
      conversations: now.conversations.map((row) => (row.key === next.key ? next : row)),
      counts: before && before !== next.status ? { ...now.counts, [before]: Math.max(0, now.counts[before] - 1), [next.status]: now.counts[next.status] + 1 } : now.counts,
    });
    setOpen((now) => (now?.key === next.key ? next : now));
  }, []);

  const changeDraft = (key: string, change: Partial<Draft>) => setDrafts((now) => ({ ...now, [key]: { ...NO_DRAFT, ...now[key], ...change } }));

  /** Sends a reply or saves a note. It runs here, so changing conversation can't lose the answer or send twice. */
  const submit = async (conversation: Conversation, kind: 'reply' | 'note') => {
    const { key } = conversation;
    const draft = drafts[key];
    if (!draft?.text.trim() || sending.current.has(key)) return;
    sending.current.add(key);
    changeDraft(key, { busy: kind, failed: undefined, problem: '', notice: '' });
    try {
      if (kind === 'reply') update({ ...conversation, status: (await client.reply(key, draft.text, draft.subject ?? '')).status });
      else await client.addNote(key, draft.text);
      changeDraft(key, { ...NO_DRAFT, busy: undefined, notice: kind === 'reply' ? words.sent : words.noteSaved });
      setVersions((now) => ({ ...now, [key]: (now[key] ?? 0) + 1 }));
    } catch (error) {
      changeDraft(key, { busy: undefined, failed: kind, problem: reason(error, kind === 'reply' ? words.sendUnknown : words.noAnswer) });
    }
    sending.current.delete(key);
  };

  const show = (key: string) => {
    const row = list?.conversations.find((item) => item.key === key);
    if (!row || row.key === open?.key) return;
    listScroll.current = scroller.current?.scrollTop ?? 0;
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
    if (returnTo.current === null) return;
    if (scroller.current) scroller.current.scrollTop = listScroll.current;
    const row = scroller.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(returnTo.current)}"]`);
    (row ?? searchBox.current)?.focus({ preventScroll: Boolean(row) });
    returnTo.current = null;
  }, [open?.key]);

  const rows = list?.conversations ?? [];
  const filtered = Object.entries(query).some(([name, value]) => name !== 'sort' && value !== '');
  let body: ReactNode;
  if (problem) {
    body = (
      <div className="msgr-state">
        <div className="gf-alert gf-alert--danger" role="alert">
          <strong>{words.loadFailed}</strong>
          <span>{problem}</span>
        </div>
        <Button variant="outline" loading={busy} onPress={() => setAttempt((n) => n + 1)}>{words.retry}</Button>
      </div>
    );
  } else if (!list) {
    body = <p className="msgr-state" role="status"><span className="gf-spinner" aria-hidden="true" /> {words.loading}</p>;
  } else if (!rows.length) {
    body = (
      <div className="msgr-state">
        <p>{filtered ? words.noMatch : words.empty}</p>
        {filtered && <Button variant="outline" onPress={() => { setQuery(NO_FILTERS); searchBox.current?.focus(); }}>{words.clear}</Button>}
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
      className={className ? `msgr ${className}` : 'msgr'}
      title={title}
      listLabel={words.list}
      detailLabel={words.conversation}
      showDetail={open !== null}
      list={(
        <div className="msgr-list">
          <Views status={query.status} counts={list?.counts} spam={list?.features.spam ?? false} words={words} onChange={(status) => setQuery((now) => ({ ...now, status }))} />
          <div className="msgr-inbox">
            {list?.emailConnected === false && (
              <div className="gf-alert gf-alert--warn msgr-connect" role="status">
                <span>{words.notConnected}</span>
                {connectHref && <a href={connectHref}>{words.connect}</a>}
              </div>
            )}
            <Filters query={query} topics={list?.topics ?? []} channels={list?.channels ?? []} channelNames={channelNames} words={words} searchBox={searchBox} onChange={(change) => setQuery((now) => ({ ...now, ...change }))} />
            <div className="msgr-scroll" ref={scroller} aria-busy={busy}>{body}</div>
            <p className="gf-visually-hidden" role="status">{list && !busy && !problem ? fill(words.found, { count: rows.length }) : ''}</p>
          </div>
        </div>
      )}
      detail={open ? (
        <ConversationView
          key={open.key}
          conversation={open}
          client={client}
          version={versions[open.key] ?? 0}
          draft={drafts[open.key] ?? NO_DRAFT}
          words={words}
          channelNames={channelNames}
          locale={locale}
          heading={heading}
          back={<Button variant="outline" tone="neutral" onPress={back} startIcon={<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 4l-6 6 6 6" /></svg>}>{words.back}</Button>}
          reason={reason}
          onDraft={(change) => changeDraft(open.key, change)}
          onSubmit={(kind) => void submit(open, kind)}
          onLoaded={update}
        />
      ) : (
        <p className="msgr-state">{rows.length > 0 && !problem ? words.choose : ''}</p>
      )}
    />
  );
}
