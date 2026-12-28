'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '@gemsforge/ui';
import type { Features } from '../types.js';
import type { MessengerWords } from './words.js';

export const KEYS = ['j', 'k', 'x', 'l', 'r', 'e', '#', '?'] as const;
export type ShortcutKey = (typeof KEYS)[number];

/** Anything that takes typed letters, and the small forms where a letter should do nothing. */
const TYPING = 'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], .msgr-picker, .msgr-confirm';

/** The shortcut a key press asks for, or null when it isn't one or something else may be meant. */
export function shortcutOf(event: KeyboardEvent): ShortcutKey | null {
  if (event.defaultPrevented || event.isComposing || event.metaKey) return null;
  const target = event.composedPath()[0];
  if (target instanceof Element && target.closest(TYPING)) return null;
  // On many keyboards these two need Alt, which can also count as Ctrl. Ctrl alone is the browser's.
  if (event.key === '#' || event.key === '?') return event.ctrlKey && !event.altKey ? null : event.key;
  if (event.ctrlKey || event.altKey || event.shiftKey) return null;
  return KEYS.find((key) => key === event.key.toLowerCase()) ?? null;
}

/** Runs `run` for each shortcut pressed inside `root`, or while nothing on the page has the focus. */
export function useShortcuts(on: boolean, root: RefObject<HTMLElement | null>, run: (key: ShortcutKey) => void): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!on) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const { target } = event;
      if (target !== document.body && target !== document.documentElement && !(target instanceof Node && root.current?.contains(target))) return;
      const key = shortcutOf(event);
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      // Holding a key moves on through the list, and does nothing else twice.
      if (!event.repeat || key === 'j' || key === 'k') latest.current(key);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [on, root]);
}

const STORED = 'messenger-shortcuts';
/** The owner's own switch, kept in this browser. On until they turn it off. */
export function useShortcutSwitch(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  // A browser can refuse storage. Then the switch works until the page is closed.
  useEffect(() => {
    try { if (localStorage.getItem(STORED) === 'off') setOn(false); } catch { /* stays on */ }
  }, []);
  return [on, useCallback((next: boolean) => {
    setOn(next);
    try { if (next) localStorage.removeItem(STORED); else localStorage.setItem(STORED, 'off'); } catch { /* for now only */ }
  }, [])];
}

/** Every shortcut there is here, and the switch that turns them off. */
export function ShortcutHelp({ on, features, words, onSwitch, onClose }: { on: boolean; features: Features; words: MessengerWords; onSwitch: (on: boolean) => void; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { box.current?.focus(); }, []);
  const list: [string[], string][] = [
    [['J', 'K'], words.keyMove],
    [['X'], words.keySelect],
    ...(features.labels ? [[['L'], words.labels] as [string[], string]] : []),
    ...(features.replies ? [[['R'], words.keyReply] as [string[], string]] : []),
    [['E'], words.close],
    ...(features.trash ? [[['#'], words.toTrash] as [string[], string]] : []),
    [['?'], words.keyHelp],
  ];
  return (
    <section ref={box} className="msgr-help" aria-label={words.shortcuts} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
      <div className="msgr-help__head">
        <h2 className="msgr-title">{words.shortcuts}</h2>
        <Button variant="outline" tone="neutral" onPress={onClose}>{words.done}</Button>
      </div>
      <dl data-off={!on || undefined}>
        {list.map(([keys, does]) => (
          <div key={does}>
            <dt>{keys.map((key) => <kbd key={key}>{key}</kbd>)}</dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>
      <label className="gf-check">
        <input type="checkbox" checked={on} onChange={(event) => onSwitch(event.currentTarget.checked)} />
        <span>{words.useShortcuts}</span>
      </label>
    </section>
  );
}
