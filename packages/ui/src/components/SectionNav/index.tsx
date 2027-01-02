// SectionNav (GemsForge/ui#120). Contract: contracts/SectionNav.contract.json. One plain anchor per page
// section, placed right after the header band (owner's spec, 15 Dec 2026, GemsForge/platform#150): sticky
// above 900px, sideways scroll on phones, --target-min targets. Styled by @gemsforge/tokens .gf-section-nav.
import { cx } from '../../internal/cx.js';

export interface SectionNavItem {
  /** The id of the section (or its heading) on this page: letters, digits and hyphens. */
  id: string;
  label: string;
}

export interface SectionNavProps {
  /** Sections in page order. An item whose id has other characters is left out, so no link points nowhere safe. */
  items: readonly SectionNavItem[];
  /** Accessible name of the navigation. */
  label?: string;
  className?: string;
}

const SAFE_ID = /^[A-Za-z0-9-]+$/;

/** Jump links to the sections of a long page. */
export function SectionNav({ items, label = 'Sections', className }: SectionNavProps) {
  const safe = items.filter((item) => SAFE_ID.test(String(item.id)));
  if (!safe.length) return null;
  return (
    <nav className={cx('gf-section-nav', className)} aria-label={label}>
      <ul className="gf-section-nav__list" role="list">
        {safe.map((item) => (
          <li key={item.id}>
            <a className="gf-section-nav__link" href={`#${item.id}`}>
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
