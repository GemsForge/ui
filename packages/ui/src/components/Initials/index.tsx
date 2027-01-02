// Initials (GemsForge/ui#301). Contract: contracts/Initials.contract.json. A round badge with a person's initials.
// It stands in for the name where there is no room for it. Styled by @gemsforge/tokens .gf-initials.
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

/** A person's initials in a round badge, in place of the name. */
export function Initials({ name, className }: InitialsProps) {
  return (
    <span className={cx('gf-initials', className)} role="img" aria-label={name} title={name}>
      {initialsOf(name)}
    </span>
  );
}
