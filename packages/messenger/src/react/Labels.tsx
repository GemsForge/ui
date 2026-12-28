'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Tag, TextField } from '@gemsforge/ui';
import { LIMITS, labelNamed } from '../rules.js';
import type { LabelChange, MailLabel } from '../types.js';
import { fill, type MessengerWords } from './words.js';

/** The labels with these ids, by name. One the site no longer has is left out. */
export const labelsWith = (labels: readonly MailLabel[], ids: readonly string[]): MailLabel[] => labels.filter((label) => ids.includes(label.id));

/** Names of labels. `most` leaves the rest as a number. */
export const LabelTags = ({ labels, most = labels.length }: { labels: MailLabel[]; most?: number }) => (
  <>
    {labels.slice(0, most).map(({ id, name }) => <Tag key={id} className="msgr-label">{name}</Tag>)}
    {labels.length > most && <span>+{labels.length - most}</span>}
  </>
);

export interface LabelPickerProps {
  id: string;
  /** Every label there is. */
  labels: MailLabel[];
  /** The ids of the ones on this conversation. */
  on: string[];
  busy: boolean;
  words: MessengerWords;
  /** Each resolves to whether it worked. */
  onChange: (change: LabelChange) => Promise<boolean>;
  onCreate: (name: string) => Promise<boolean>;
  onClose: () => void;
}

/** Every label as a checkbox, which changes at once, with one field to find a label or make a new one. */
export function LabelPicker({ id, labels, on, busy, words, onChange, onCreate, onClose }: LabelPickerProps) {
  const [text, setText] = useState('');
  /** The label that is changing, shown as it was asked for until the answer is there. */
  const [changing, setChanging] = useState<{ id: string; on: boolean } | null>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useLayoutEffect(() => { field.current?.focus(); }, []);

  const typed = text.trim();
  const found = labels.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()));
  const exact = labelNamed(labels, typed);
  const put = async (label: MailLabel, isOn: boolean): Promise<void> => {
    if (busy) return;
    setChanging({ id: label.id, on: isOn });
    await onChange(isOn ? { add: [label.id], remove: [] } : { add: [], remove: [label.id] });
    setChanging(null);
  };
  /** Enter, or the button: the label with this name, made first when there is none. */
  const submit = async (): Promise<void> => {
    if (busy || !typed) return;
    if (exact) {
      if (!on.includes(exact.id)) await put(exact, true);
      setText('');
    } else if (await onCreate(typed)) {
      setText('');
      field.current?.focus();
    }
  };
  return (
    <form className="msgr-picker" id={id} aria-label={words.labels} aria-busy={busy} onSubmit={(event) => { event.preventDefault(); void submit(); }} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
      <div className="msgr-picker__find">
        <TextField ref={field} label={words.findLabel} showLabel={false} placeholder={words.findLabel} maxLength={LIMITS.label} value={text} onChange={setText} />
        <Button variant="outline" tone="neutral" onPress={onClose}>{words.done}</Button>
      </div>
      {found.length > 0 && (
        <ul>
          {found.map((label) => (
            <li key={label.id}>
              <label>
                <input type="checkbox" checked={changing?.id === label.id ? changing.on : on.includes(label.id)} aria-disabled={busy || undefined} onChange={(event) => void put(label, event.currentTarget.checked)} />
                <span>{label.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {/* Not `loading`: that announces the button itself, which is gone once the label is there. */}
      {typed && !exact
        ? <Button type="submit" variant="outline" className="msgr-picker__new" disabled={busy} focusableWhenDisabled>{fill(words.createLabel, { name: typed })}</Button>
        : !labels.length && <p className="gf-hint">{words.noLabels}</p>}
    </form>
  );
}
