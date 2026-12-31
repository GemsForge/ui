'use client';
import { useId, useState, type RefObject } from 'react';
import { Button, Field, TextField } from '@gemsforge/ui';
import { LIMITS, SORTS, type Sort } from '../rules.js';
import type { ConversationList, Features, MailLabel } from '../types.js';
import { NO_FILTERS, type ListQuery, type View } from './client.js';
import { ViewIcon } from './parts.js';
import type { MessengerWords } from './words.js';

const VIEWS = ['new', 'needs-reply', 'replied', 'closed'] as const;

export interface ViewsProps {
  view: View | 'templates';
  counts: ConversationList['counts'] | undefined;
  features: Features | undefined;
  words: MessengerWords;
  onChange: (view: View | 'templates') => void;
}

/** One button per status, with how many are in it, then the trash and the templates. "All" leaves spam out, as the list does. */
export function Views({ view: shown, counts, features, words, onChange }: ViewsProps) {
  const views: [View | 'templates', string, number | undefined][] = [
    ['', words.all, counts && VIEWS.reduce((sum, view) => sum + counts[view], 0)],
    ...[...VIEWS, ...(features?.spam ? (['spam'] as const) : [])].map((view): [View, string, number | undefined] => [view, words.statuses[view], counts?.[view]]),
    ...(features?.trash ? [['trash', words.trash, counts?.trash] as [View, string, number | undefined]] : []),
    ...(features?.templates ? [['templates', words.templates, undefined] as ['templates', string, undefined]] : []),
  ];
  return (
    <div className="msgr-views" role="group" aria-label={words.show}>
      {views.map(([value, label, count]) => (
        <button key={value} type="button" className="msgr-view" aria-pressed={shown === value} onClick={() => onChange(value)}>
          <ViewIcon of={value} />
          <span className="msgr-view__name msgr-word">{label}</span> {count !== undefined && <span className="msgr-count">{count}</span>}
        </button>
      ))}
    </div>
  );
}

export interface FiltersProps {
  query: ListQuery;
  topics: string[];
  channels: string[];
  labels: MailLabel[];
  channelNames: Readonly<Record<string, string>>;
  words: MessengerWords;
  searchBox: RefObject<HTMLInputElement | null>;
  onChange: (change: Partial<ListQuery>) => void;
}

/** Search, and the less-used filters behind one button. */
export function Filters({ query, topics, channels, labels, channelNames, words, searchBox, onChange }: FiltersProps) {
  const [shown, setShown] = useState(false);
  const panel = useId();
  const active = [query.topic, query.channel, query.label, query.since, query.until].filter(Boolean).length + (query.sort === NO_FILTERS.sort ? 0 : 1);
  const picker = (label: string, name: 'topic' | 'channel' | 'label', options: string[], nameOf = (value: string) => value, fewest = 2) =>
    (options.length >= fewest || query[name]) && (
      <Field label={label}>
        <select className="gf-input" value={query[name]} onChange={(event) => onChange({ [name]: event.currentTarget.value })}>
          <option value="">{words.any}</option>
          {[...new Set([...options, query[name]])].filter(Boolean).map((value) => <option key={value} value={value}>{nameOf(value)}</option>)}
        </select>
      </Field>
    );
  const date = (label: string, name: 'since' | 'until') => (
    <Field label={label}>
      <input className="gf-input" type="date" value={query[name]} onChange={(event) => onChange({ [name]: event.currentTarget.value })} />
    </Field>
  );
  return (
    <div className="msgr-find" role="search">
      <div className="msgr-search">
        <TextField ref={searchBox as RefObject<HTMLInputElement & HTMLTextAreaElement>} kind="search" label={words.search} showLabel={false} placeholder={words.search} maxLength={LIMITS.search} value={query.q} onChange={(q) => onChange({ q })} />
        <Button variant="outline" tone="neutral" aria-expanded={shown} aria-controls={shown ? panel : undefined} onPress={() => setShown(!shown)}>
          {words.filters}{active > 0 && ` (${active})`}
        </Button>
      </div>
      {shown && (
        <div className="msgr-filters" id={panel} role="group" aria-label={words.filters}>
          <Field label={words.sort}>
            <select className="gf-input" value={query.sort} onChange={(event) => onChange({ sort: event.currentTarget.value as Sort })}>
              {SORTS.map((sort) => <option key={sort} value={sort}>{words.sorts[sort]}</option>)}
            </select>
          </Field>
          {picker(words.topic, 'topic', topics)}
          {picker(words.channel, 'channel', channels, (value) => channelNames[value] ?? value)}
          {picker(words.labels, 'label', labels.map(({ id }) => id), (value) => labels.find(({ id }) => id === value)?.name ?? words.labelGone, 1)}
          {date(words.since, 'since')}
          {date(words.until, 'until')}
          <Button variant="outline" tone="neutral" disabled={!active} focusableWhenDisabled onPress={() => onChange({ ...NO_FILTERS, status: query.status, q: query.q })}>{words.clear}</Button>
        </div>
      )}
    </div>
  );
}
