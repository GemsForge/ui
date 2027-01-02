// ItemLabel (GemsForge/ui#301). Contract: contracts/ItemLabel.contract.json. A picture, a name and one short line, for
// a table's row header or cell. Styled by @gemsforge/tokens .gf-item-label.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface ItemLabelProps {
  /** Initials, a KindIcon or an AppLogo with its words hidden. */
  media?: ReactNode;
  /** The name. */
  children: ReactNode;
  /** One short line under the name, such as the next step. */
  note?: ReactNode;
  className?: string;
}

/** A picture beside a name and one short line. */
export function ItemLabel({ media, children, note, className }: ItemLabelProps) {
  return (
    <span className={cx('gf-item-label', className)}>
      {media}
      <span className="gf-item-label__text">
        <span className="gf-item-label__name">{children}</span>
        {note && (
          <>
            <span className="gf-visually-hidden">, </span>
            <span className="gf-item-label__note">{note}</span>
          </>
        )}
      </span>
    </span>
  );
}
