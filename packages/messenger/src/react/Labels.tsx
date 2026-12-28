'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Tag, TextField } from '@gemsforge/ui';
import { LIMITS, labelNamed } from '../rules.js';
import type { MailLabel } from '../types.js';
import { fill, type MessengerWords } from './words.js';

/** The labels with these ids, by name. One the site no longer has is left out. */
export const labelsWith = (labels: readonly MailLabel[], ids: readonly string[]): MailLabel[] => labels.filter((label) => ids.includes(label.id));

const HUES = 8;
/** A color for a label, always the same one. Ids that count up, as a mailbox gives them, get a different one each time. */
export const hueOf = (id: string): number => [...id].reduce((sum, char) => (sum * 10 + char.charCodeAt(0)) % HUES, 0);

/** A tag in the label's color. The name beside it says which label it is, so the color never has to. */
const LabelIcon = ({ id }: { id: string }) => (
  <svg className="msgr-label__icon" data-hue={hueOf(id)} viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M3.5 2h6.2a1.5 1.5 0 0 1 1.06.44l7.3 7.3a1.5 1.5 0 0 1 0 2.12l-6.2 6.2a1.5 1.5 0 0 1-2.12 0L2.44 10.76A1.5 1.5 0 0 1 2 9.7V3.5A1.5 1.5 0 0 1 3.5 2zM6.3 4.7a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z" />
  </svg>
);

/** Names of labels. `most` leaves the rest as a number. */
export const LabelTags = ({ labels, most = labels.length }: { labels: MailLabel[]; most?: number }) => (
  <>
    {labels.slice(0, most).map(({ id, name }) => <Tag key={id} className="msgr-label" data-hue={hueOf(id)}><LabelIcon id={id} /><span>{name}</span></Tag>)}
    {labels.length > most && <span>+{labels.length - most}</span>}
  </>
);

export interface LabelPickerProps {
  id: string;
  /** Every label there is. */
  labels: MailLabel[];
  /** The ids of the ones on this conversation, as they were asked for. */
  on: string[];
  /** True while something isn't saved yet. More can be ticked meanwhile. */
  busy: boolean;
  words: MessengerWords;
  onChange: (id: string, on: boolean) => void;
  /** Resolves to whether it was made. */
  onCreate: (name: string) => Promise<boolean>;
  onClose: () => void;
  /** Ids of the ones that only some of the conversations have. */
  some?: string[];
  /** Saves what was ticked. Without it each tick is saved at once. */
  onApply?: () => void;
  /** Whose labels these are, when that isn't already on the screen. */
  whose?: string;
}

/** Every label as a checkbox, which changes at once, with one field to find a label or make a new one. */
export function LabelPicker({ id, labels, on, busy, words, onChange, onCreate, onClose, some = [], onApply, whose }: LabelPickerProps) {
  const [text, setText] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const [creating, setCreating] = useState(false);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useLayoutEffect(() => { field.current?.focus(); }, []);

  const typed = text.trim();
  const found = labels.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()));
  const exact = labelNamed(labels, typed);
  /** Enter, or the button: the label with this name, made first when there is none. */
  const submit = async (): Promise<void> => {
    if (creating) return;
    if (!typed) {
      onApply?.();
      return;
    }
    if (exact) {
      if (!on.includes(exact.id)) onChange(exact.id, true);
      setText('');
      return;
    }
    setCreating(true);
    const made = await onCreate(typed);
    setCreating(false);
    if (!made) return;
    setText('');
    // Unless the owner has gone on to something else.
    const at = document.activeElement;
    if (!at || at === document.body || form.current?.contains(at)) field.current?.focus();
  };
  return (
    <form ref={form} className="msgr-picker" id={id} aria-label={whose ? `${words.labels}: ${whose}` : words.labels} aria-busy={busy || creating} onSubmit={(event) => { event.preventDefault(); void submit(); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } }}>
      {whose && <p className="gf-hint">{whose}</p>}
      <div className="msgr-picker__find">
        <TextField ref={field} label={words.findLabel} showLabel={false} placeholder={words.findLabel} readOnly={creating} maxLength={LIMITS.label} value={text} onChange={setText} />
        {onApply
          ? <span className="msgr-picker__do"><Button variant="ghost" className="msgr-quiet" onPress={onClose}>{words.cancel}</Button><Button onPress={onApply}>{words.apply}</Button></span>
          : <Button variant="outline" tone="neutral" onPress={onClose}>{words.done}</Button>}
      </div>
      {found.length > 0 && (
        <ul>
          {found.map((label) => (
            <li key={label.id}>
              <label>
                <input type="checkbox" ref={(box) => { if (box) box.indeterminate = some.includes(label.id); }} checked={on.includes(label.id)} onChange={(event) => onChange(label.id, event.currentTarget.checked)} />
                <LabelIcon id={label.id} />
                <span>{label.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {/* Not `loading`: that announces the button itself, which is gone once the label is there. */}
      {typed && !exact
        ? <Button type="submit" variant="outline" className="msgr-picker__new" disabled={creating} focusableWhenDisabled>{fill(words.createLabel, { name: typed })}</Button>
        : !labels.length && <p className="gf-hint">{words.noLabels}</p>}
    </form>
  );
}
