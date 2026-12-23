'use client';
// TagGroup (GemsForge/ui#7). Contract: contracts/TagGroup.contract.json. Built on React Aria Components:
// RAC TagGroup + TagList + Tag. One tab stop for the whole set; arrow keys move between tags; Delete or
// Backspace removes the focused tag (and its × button removes it by pointer); tags can be selectable.
// Seeded from the tax client admin Chip (removable filter); styled by @gemsforge/tokens .gf-tag-group,
// .gf-tag-list, .gf-tag and .gf-badge. A plain status label is Tag.
import { forwardRef, type ReactNode } from 'react';
import {
  Button as RACButton,
  Label,
  Tag as RACTag,
  TagGroup as RACTagGroup,
  TagList,
  Text,
  type Key,
  type TagGroupProps as RACTagGroupProps,
} from 'react-aria-components';
import { cx } from '../../internal/cx.js';
import { TAG_TONES, type TagTone } from '../Tag/index.js';

export interface TagGroupItem {
  /** Unique within the group; onRemove and the selection report it. */
  id: Key;
  /** What the tag shows. */
  label: ReactNode;
  /** The tag's text for assistive technology and typeahead; required when label is not a string or number. */
  textValue?: string;
  /** This tag's tone; defaults to the group's. */
  tone?: TagTone;
}

type PassThrough = Omit<RACTagGroupProps, 'children' | 'className' | 'style' | 'onRemove' | 'selectionMode' | 'render' | 'slot'>;

export interface TagGroupProps extends PassThrough {
  /** The group's visible label, like "Active filters". Required even when hidden. */
  label: string;
  /** false hides the label visually only; it stays the grid's accessible name. */
  showLabel?: boolean;
  /** The tags. */
  items: Iterable<TagGroupItem>;
  /** Tone of every tag; an item's own tone wins. */
  tone?: TagTone;
  /** Makes the tags removable (remove button, Delete, Backspace). Remove the ids from items here. */
  onRemove?: (keys: Set<Key>) => void;
  /** First word of each remove button's name; the tag's text follows. */
  removeLabel?: string;
  /** Makes the tags selectable. */
  selectionMode?: 'none' | 'single' | 'multiple';
  /** Help text under the label, tied with aria-describedby. */
  description?: ReactNode;
  className?: string;
}

// The tag's text for assistive technology and typeahead: the label when it is a string or number,
// else textValue. Without one the remove button would be named "Remove [object Object]".
function textFor(item: TagGroupItem): string {
  if (item.textValue !== undefined) return item.textValue;
  if (typeof item.label === 'string' || typeof item.label === 'number') return String(item.label);
  if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
    console.warn(`TagGroup: tag "${String(item.id)}" has a label that is not a string or number, so it needs textValue.`);
  }
  return String(item.id);
}

/**
 * A labelled set of tags, for active filters (removable) or a choice of categories (selectable).
 * Pass the tags as `items`; `onRemove` makes them removable, `selectionMode` makes them selectable.
 */
export const TagGroup = forwardRef<HTMLDivElement, TagGroupProps>(function TagGroup(
  { label, showLabel = true, items, tone = 'neutral', onRemove, removeLabel = 'Remove', selectionMode = 'none', description, className, ...rest },
  ref,
) {
  const selectable = selectionMode !== 'none';
  return (
    <RACTagGroup {...rest} ref={ref} className={cx('gf-tag-group', className)} onRemove={onRemove} selectionMode={selectionMode}>
      <Label className={cx('gf-label', !showLabel && 'gf-visually-hidden')}>{label}</Label>
      {description && (
        <Text slot="description" elementType="p" className="gf-hint">
          {description}
        </Text>
      )}
      <TagList className="gf-tag-list" items={items}>
        {(item: TagGroupItem) => {
          const itemTone = item.tone ?? tone;
          return (
            <RACTag
              id={item.id}
              textValue={textFor(item)}
              className={cx('gf-badge', 'gf-tag', TAG_TONES.has(itemTone) && `gf-badge--${itemTone}`, selectable && 'gf-tag--selectable')}
            >
              {item.label}
              {/* RAC names the remove button "<removeLabel> <tag text>" (aria-labelledby the button and the tag). It is
                  out of the tab order, so the group stays one tab stop: keyboard users remove with Delete or Backspace. */}
              {onRemove && (
                <RACButton slot="remove" className="gf-tag__remove" aria-label={removeLabel} excludeFromTabOrder>
                  <span aria-hidden="true">×</span>
                </RACButton>
              )}
            </RACTag>
          );
        }}
      </TagList>
    </RACTagGroup>
  );
});
