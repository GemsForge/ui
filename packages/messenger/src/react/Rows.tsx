'use client';
import { Checkbox, GridList, GridListItem, type Selection } from 'react-aria-components';
import { Tag, type TagTone } from '@gemsforge/ui';
import type { Conversation, MailLabel, Status } from '../types.js';
import { ViewIcon } from './parts.js';
import type { Draft, LabelWork } from './ConversationView.js';
import { LabelTags, labelsWith } from './Labels.js';
import { shortTime } from './time.js';
import type { MessengerWords } from './words.js';

const TONES: Record<Status, TagTone> = { new: 'accent', 'needs-reply': 'warn', replied: 'ok', closed: 'neutral', spam: 'danger' };

export interface RowsProps {
  rows: Conversation[];
  openKey: string | null;
  drafts: Readonly<Record<string, Draft>>;
  /** Whether the site uses next actions. */
  nextActions: boolean;
  labelWork: Readonly<Record<string, LabelWork>>;
  /** Every label there is. */
  labels: MailLabel[];
  words: MessengerWords;
  channelNames: Readonly<Record<string, string>>;
  locale: string | undefined;
  onOpen: (key: string) => void;
  /** The selected keys, or null when rows can't be selected. */
  selected: ReadonlySet<string> | null;
  onSelect: (keys: ReadonlySet<string>) => void;
  /** Whether typing a name jumps to it. Off while single letters do something else. */
  typeAhead: boolean;
}

/**
 * The conversations. A React Aria GridList, so the whole list is one Tab stop: arrows move, Enter opens, and the next
 * Tab goes to the open conversation instead of through every row. While something is selected, pressing a row selects it too.
 */
export function Rows({ rows, openKey, drafts, labelWork, nextActions, labels, words, channelNames, locale, onOpen, selected, onSelect, typeAhead }: RowsProps) {
  const selection = selected && {
    selectionMode: 'multiple' as const,
    selectedKeys: selected,
    onSelectionChange: (keys: Selection) => onSelect(new Set(keys === 'all' ? rows.map(({ key }) => key) : [...keys].map(String))),
  };
  return (
    <GridList {...selection} disallowTypeAhead={!typeAhead} className="msgr-rows" aria-label={words.list} items={rows} dependencies={[openKey, drafts, labelWork, nextActions, labels, words, channelNames, locale, selected !== null]} onAction={(key) => onOpen(String(key))}>
      {(row: Conversation) => {
        const time = shortTime(row.lastAt, words, locale);
        const { failed, unknown } = drafts[row.key] ?? {};
        const failure = failed && (unknown ? words.notKnown : failed === 'reply' ? words.notSent : words.notSaved);
        const labelFailure = labelWork[row.key]?.failed && words.labelNotChanged;
        const channels = row.channels.map((channel) => channelNames[channel] ?? channel).join(', ');
        const preview = row.previewIsYours ? `${words.you}: ${row.preview}` : row.preview;
        const next = nextActions && row.nextAction && `${words.next}: ${row.nextAction}`;
        const has = labelsWith(labels, row.labels);
        const isOpen = row.key === openKey;
        const spoken = [row.name, words.statuses[row.status], failure, labelFailure, row.topic, preview, has.length > 0 && `${words.labels}: ${has.map(({ name }) => name).join(', ')}`, channels, time, next, isOpen && words.opened].filter(Boolean).join(', ');
        return (
          <GridListItem id={row.key} textValue={spoken} className="msgr-row" data-open={isOpen || undefined} data-new={row.status === 'new' || undefined}>
            {selected && <Checkbox slot="selection" className="msgr-pick"><span className="msgr-pick__box"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg></span></Checkbox>}
            <span className="msgr-row__body">
            <span className="msgr-row__top">
              <span className="msgr-row__name">{row.name}</span>
              <time dateTime={row.lastAt}>{time}</time>
            </span>
            {row.topic && <span className="msgr-row__topic">{row.topic}</span>}
            <span className="msgr-row__preview">{preview}</span>
            <span className="msgr-row__meta">
              <Tag tone={TONES[row.status]}><ViewIcon of={row.status} size={14} /><span className="msgr-word">{words.statuses[row.status]}</span></Tag>
              {failure && <Tag tone="danger">{failure}</Tag>}
              {labelFailure && <Tag tone="danger">{labelFailure}</Tag>}
              <LabelTags labels={has} most={3} />
              <span>{channels}</span>
            </span>
            {next && <span className="msgr-row__next">{next}</span>}
            </span>
          </GridListItem>
        );
      }}
    </GridList>
  );
}
