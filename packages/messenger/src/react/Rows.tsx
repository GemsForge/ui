'use client';
import { GridList, GridListItem } from 'react-aria-components';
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
}

/**
 * The conversations. A React Aria GridList, so the whole list is one Tab stop: arrows move, Enter opens, and the next
 * Tab goes to the open conversation instead of through every row.
 */
export function Rows({ rows, openKey, drafts, labelWork, nextActions, labels, words, channelNames, locale, onOpen }: RowsProps) {
  return (
    <GridList className="msgr-rows" aria-label={words.list} items={rows} dependencies={[openKey, drafts, labelWork, nextActions, labels, words, channelNames, locale]} onAction={(key) => onOpen(String(key))}>
      {(row: Conversation) => {
        const time = shortTime(row.lastAt, words, locale);
        const { failed, unknown } = drafts[row.key] ?? {};
        const failure = failed && (unknown ? words.notKnown : failed === 'reply' ? words.notSent : words.notSaved);
        const labelFailure = labelWork[row.key]?.failed && words.labelNotChanged;
        const channels = row.channels.map((channel) => channelNames[channel] ?? channel).join(', ');
        const next = nextActions && row.nextAction && `${words.next}: ${row.nextAction}`;
        const has = labelsWith(labels, row.labels);
        const isOpen = row.key === openKey;
        const spoken = [row.name, words.statuses[row.status], failure, labelFailure, row.topic, row.preview, has.length > 0 && `${words.labels}: ${has.map(({ name }) => name).join(', ')}`, channels, time, next, isOpen && words.opened].filter(Boolean).join(', ');
        return (
          <GridListItem id={row.key} textValue={spoken} className="msgr-row" data-open={isOpen || undefined} data-new={row.status === 'new' || undefined}>
            <span className="msgr-row__top">
              <span className="msgr-row__name">{row.name}</span>
              <time dateTime={row.lastAt}>{time}</time>
            </span>
            {row.topic && <span className="msgr-row__topic">{row.topic}</span>}
            <span className="msgr-row__preview">{row.preview}</span>
            <span className="msgr-row__meta">
              <Tag tone={TONES[row.status]}><ViewIcon of={row.status} size={14} />{words.statuses[row.status]}</Tag>
              {failure && <Tag tone="danger">{failure}</Tag>}
              {labelFailure && <Tag tone="danger">{labelFailure}</Tag>}
              <LabelTags labels={has} most={3} />
              <span>{channels}</span>
            </span>
            {next && <span className="msgr-row__next">{next}</span>}
          </GridListItem>
        );
      }}
    </GridList>
  );
}
