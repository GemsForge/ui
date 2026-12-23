'use client';
// Term (GemsForge/ui#149). Contract: contracts/Term.contract.json. A word with a definition tooltip: a
// dotted underline, and a dark box with the definition and an optional "Example:" line on hover, focus or
// tap. The tip is linked by aria-describedby, closes on Escape, flips above the word when there is no room
// below, and is placed with position: fixed while open, so a scrolling StatusTable never clips it.
// Styled by @gemsforge/tokens .gf-term. Without script, the CSS still shows it on hover and focus.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface TermProps {
  /** The word or short phrase. */
  children: ReactNode;
  /** What it means, in one or two sentences. */
  definition: ReactNode;
  /** An optional example, shown as "Example: …". */
  example?: ReactNode;
  /** Word before the example. Default "Example:". */
  exampleLabel?: string;
  /** Extra class on the word button, for example a chip. */
  wordClassName?: string;
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

const GAP = 6;
const EDGE = 8;
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** A word whose definition shows in a tooltip. */
export function Term({ children, definition, example, exampleLabel = 'Example:', wordClassName, density = 'default', className }: TermProps) {
  const id = `${useId()}-tip`;
  const word = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLSpanElement>(null);
  const justFocused = useRef(false);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; place: 'top' | 'bottom' } | null>(null);

  useEffect(() => setReady(true), []);

  const place = useCallback(() => {
    const w = word.current;
    const t = tip.current;
    if (!w || !t) return;
    const r = w.getBoundingClientRect();
    const h = t.offsetHeight;
    const width = t.offsetWidth;
    const below = window.innerHeight - r.bottom;
    const up = below < h + GAP + EDGE && r.top > below;
    const left = Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE));
    setPos({ top: up ? r.top - h - GAP : r.bottom + GAP, left, place: up ? 'top' : 'bottom' });
  }, []);

  useIsoLayoutEffect(() => {
    if (!open) return setPos(null);
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const outside = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);

  return (
    <span
      ref={root}
      className={cx('gf-term', density === 'compact' && 'gf-compact', className)}
      data-ready={ready ? '' : undefined}
      data-open={open ? '' : undefined}
      data-place={pos?.place}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (document.activeElement !== word.current) setOpen(false);
      }}
    >
      <button
        ref={word}
        type="button"
        className={cx('gf-term__word', wordClassName)}
        aria-describedby={id}
        onFocus={() => {
          justFocused.current = true;
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onPointerDown={() => {
          // A tap on a word that isn't focused yet opens it (through focus); a tap on a focused word toggles it.
          justFocused.current = document.activeElement !== word.current;
        }}
        onClick={() => {
          if (justFocused.current) setOpen(true);
          else setOpen((o) => !o);
          justFocused.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        {children}
      </button>
      <span ref={tip} id={id} role="tooltip" className="gf-term__tip" style={open && pos ? { top: pos.top, left: pos.left } : undefined}>
        <span className="gf-term__def">{definition}</span>
        {example && (
          <span className="gf-term__example">
            {exampleLabel} {example}
          </span>
        )}
      </span>
    </span>
  );
}
