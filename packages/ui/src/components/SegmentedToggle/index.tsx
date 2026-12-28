'use client';
// SegmentedToggle (GemsForge/ui#227). Contract: contracts/SegmentedToggle.contract.json. A few exclusive choices
// side by side, one native toggle button each, after Aura Logbook's own SegmentedToggle and ModeSwitch's markup.
// Styled by @gemsforge/tokens .gf-segmented.
import type { HTMLAttributes } from 'react';
import { cx } from '../../internal/cx.js';

export interface SegmentedToggleOption<T extends string = string> {
  /** Unique within the group; onChange reports it. */
  value: T;
  label: string;
}

export interface SegmentedToggleProps<T extends string = string> extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'aria-label' | 'onChange' | 'role'> {
  /** Accessible name of the group, for example "Insights period". */
  label: string;
  /** The choices in order. */
  options: readonly SegmentedToggleOption<T>[];
  /** The chosen option's value. */
  value: T;
  /** Called with an option's value each time it is pressed, even when it is already chosen. */
  onChange: (value: T) => void;
  /** Id of the region the choice changes; sets aria-controls on each button. */
  controls?: string;
}

/** Two to four exclusive choices that apply at once. The app holds the value. */
export function SegmentedToggle<T extends string>({ label, options, value, onChange, controls, className, ...rest }: SegmentedToggleProps<T>) {
  return (
    <div {...rest} className={cx('gf-segmented', className)} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} aria-controls={controls} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
