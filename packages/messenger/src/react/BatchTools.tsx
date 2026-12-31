'use client';
import { useRef, useState, type RefObject } from 'react';
import type { Conversation, Features, LabelChange, MailLabel } from '../types.js';
import { LabelPicker } from './Labels.js';
import { IconButton } from './parts.js';
import { fill, type MessengerWords } from './words.js';

export interface BatchBarProps {
  /** How many rows there are, and how many of them are selected. */
  total: number;
  count: number;
  busy: boolean;
  features: Features;
  words: MessengerWords;
  onAll: (on: boolean) => void;
  labelsOpen: boolean;
  labelButton: RefObject<HTMLButtonElement | null>;
  onLabels: () => void;
  onClose: () => void;
  onTrash: () => void;
  helpOpen: boolean;
  helpButton: RefObject<HTMLButtonElement | null>;
  onHelp: () => void;
}

/** Above the rows: select all, then what can be done with what is selected. */
export function BatchBar({ total, count, busy, features, words, onAll, labelsOpen, labelButton, onLabels, onClose, onTrash, helpOpen, helpButton, onHelp }: BatchBarProps) {
  const all = useRef<HTMLInputElement | null>(null);
  return (
    <div className="msgr-batch" role="group" aria-label={count ? fill(words.selected, { count }) : words.selectAll}>
      <label className="msgr-batch__all">
        <input type="checkbox" ref={(box) => { all.current = box; if (box) box.indeterminate = count > 0 && count < total; }} checked={count > 0 && count === total} onChange={(event) => onAll(event.currentTarget.checked)} />
        <span>{count ? fill(words.selected, { count }) : words.selectAll}</span>
      </label>
      {count > 0 ? (
        <>
          {features.labels && <IconButton quiet icon="labels" label={words.labels} buttonRef={labelButton} disabled={busy} aria-expanded={labelsOpen} onPress={onLabels} />}
          <IconButton quiet icon="close" label={words.close} disabled={busy} onPress={onClose} />
          {features.trash && <IconButton quiet icon="trash" label={words.toTrash} disabled={busy} onPress={onTrash} />}
          {/* This button goes away with the selection, so the focus moves on first. */}
          <IconButton quiet icon="clear" label={words.clearSelection} onPress={() => { all.current?.focus(); onAll(false); }} />
        </>
      ) : <IconButton quiet icon="keys" label={words.shortcuts} buttonRef={helpButton} aria-expanded={helpOpen} onPress={onHelp} />}
    </div>
  );
}

export interface BatchLabelsProps {
  id: string;
  rows: Conversation[];
  labels: MailLabel[];
  words: MessengerWords;
  /** Resolves to the label, made when there was none. Rejects when it couldn't be. */
  onCreate: (name: string) => Promise<MailLabel>;
  reason: (error: unknown) => string;
  onApply: (change: LabelChange) => void;
  onClose: () => void;
}

/** The labels of several conversations. What is ticked is saved in one go, so one Undo reverses it. */
export function BatchLabels({ id, rows, labels, words, onCreate, reason, onApply, onClose }: BatchLabelsProps) {
  const [wanted, setWanted] = useState<Readonly<Record<string, boolean>>>({});
  const [problem, setProblem] = useState('');
  const having = (label: string) => rows.filter((row) => row.labels.includes(label)).length;
  const on = labels.filter((label) => wanted[label.id] ?? having(label.id) === rows.length).map((label) => label.id);
  const some = labels.filter((label) => wanted[label.id] === undefined && having(label.id) > 0 && having(label.id) < rows.length).map((label) => label.id);
  const pick = (value: boolean) => labels.filter((label) => wanted[label.id] === value).map((label) => label.id);
  return (
    <>
      <LabelPicker
        id={id}
        labels={labels}
        on={on}
        some={some}
        busy={false}
        words={words}
        {...(rows.length === 1 && { whose: rows[0]!.name })}
        onChange={(label, value) => setWanted((now) => ({ ...now, [label]: value }))}
        onCreate={async (name) => {
          setProblem('');
          try {
            const made = await onCreate(name);
            setWanted((now) => ({ ...now, [made.id]: true }));
            return true;
          } catch (error) {
            setProblem(reason(error));
            return false;
          }
        }}
        onApply={() => onApply({ add: pick(true), remove: pick(false) })}
        onClose={onClose}
      />
      {problem && <p className="gf-alert gf-alert--danger msgr-note-bar" role="alert">{problem}</p>}
    </>
  );
}
