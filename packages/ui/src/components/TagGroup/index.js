// TagGroup (GemsForge/ui#7). Contract: contracts/TagGroup.contract.json. Built on React Aria Components:
// RAC TagGroup + TagList + Tag. One tab stop for the whole set; arrow keys move between tags; Delete or
// Backspace removes the focused tag (and its × button removes it by pointer); tags can be selectable.
// Seeded from the tax client admin Chip (removable filter); styled by @gemsforge/tokens .gf-tag-group,
// .gf-tag-list, .gf-tag and .gf-badge. A plain status label is Tag.
import { createElement as h, forwardRef } from 'react';
import { Button as RACButton, Label, Tag as RACTag, TagGroup as RACTagGroup, TagList, Text } from 'react-aria-components';
import { cx } from '../../internal/cx.js';

const TONES = new Set(['accent', 'ok', 'warn', 'danger', 'info']);

// The tag's text for assistive technology and typeahead: the label when it is a string or number,
// else textValue. Without one the remove button would be named "Remove [object Object]".
function textFor(item) {
  if (item.textValue !== undefined) return item.textValue;
  if (typeof item.label === 'string' || typeof item.label === 'number') return String(item.label);
  if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
    console.warn(`TagGroup: tag "${item.id}" has a label that is not a string or number, so it needs textValue.`);
  }
  return String(item.id);
}

/**
 * A labelled set of tags, for active filters (removable) or a choice of categories (selectable).
 * Pass the tags as `items`; `onRemove` makes them removable, `selectionMode` makes them selectable.
 */
export const TagGroup = forwardRef(function TagGroup(
  {
    label,
    showLabel = true,
    items,
    tone = 'neutral',
    onRemove,
    removeLabel = 'Remove',
    selectionMode = 'none',
    selectedKeys,
    defaultSelectedKeys,
    onSelectionChange,
    disabledKeys,
    description,
    className,
    ...rest
  },
  ref,
) {
  const selectable = selectionMode !== 'none';
  return h(
    RACTagGroup,
    {
      ...rest,
      ref,
      className: cx('gf-tag-group', className),
      onRemove,
      selectionMode,
      selectedKeys,
      defaultSelectedKeys,
      onSelectionChange,
      disabledKeys,
    },
    h(Label, { className: cx('gf-label', !showLabel && 'gf-visually-hidden') }, label),
    description && h(Text, { slot: 'description', elementType: 'p', className: 'gf-hint' }, description),
    h(
      TagList,
      { className: 'gf-tag-list', items },
      (item) => {
        const itemTone = item.tone ?? tone;
        return h(
          RACTag,
          {
            id: item.id,
            textValue: textFor(item),
            className: cx(
              'gf-badge',
              'gf-tag',
              TONES.has(itemTone) && `gf-badge--${itemTone}`,
              selectable && 'gf-tag--selectable',
            ),
          },
          item.label,
          // RAC names the remove button "<removeLabel> <tag text>" (aria-labelledby the button and the tag). It is
          // out of the tab order, so the group stays one tab stop: keyboard users remove with Delete or Backspace.
          onRemove &&
            h(RACButton, { slot: 'remove', className: 'gf-tag__remove', 'aria-label': removeLabel, excludeFromTabOrder: true }, h('span', { 'aria-hidden': 'true' }, '×')),
        );
      },
    ),
  );
});
