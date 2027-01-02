// Initials (GemsForge/ui#301). Contract: contracts/Initials.contract.json. A round badge with a person's initials.
// Decorative: the full name sits beside it. Styled by @gemsforge/tokens .gf-initials.
import { cx } from '../../internal/cx.js';

export interface InitialsProps {
  /** The full name, for example "Jordan Ellis". */
  name: string;
  className?: string;
}

/** The first letters of the first and last word of a name. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((w) => [...(w ?? '')][0] ?? '').join('').toUpperCase() || '?';
}

/** A person's initials in a round badge. */
export function Initials({ name, className }: InitialsProps) {
  return (
    <span className={cx('gf-initials', className)} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
