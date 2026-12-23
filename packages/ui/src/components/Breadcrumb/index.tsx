// Breadcrumb (GemsForge/ui#189). Contract: contracts/Breadcrumb.contract.json. The trail from the top level to
// the current page, after the portfolio Studio's own breadcrumb. No hooks, so a server component can render it.
// Styled by @gemsforge/tokens .gf-breadcrumb, which also draws the separators.
import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface BreadcrumbItem {
  label: string;
  /** Where the level lives. Ignored on the last item; an earlier item without one is plain text. */
  href?: string;
}

export type BreadcrumbLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export interface BreadcrumbProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'aria-label'> {
  /** The trail, top level first and the current page last. */
  items: readonly BreadcrumbItem[];
  /** Accessible name of the navigation. */
  label?: string;
  /** Renders a link with a client router; spread the props. Defaults to <a>. */
  renderLink?: (props: BreadcrumbLinkProps) => ReactNode;
}

const anchor = (props: BreadcrumbLinkProps) => <a {...props} />;

/** Where the current page sits: a link per level above it, then its own name. An empty trail renders nothing. */
export function Breadcrumb({ items, label = 'Breadcrumb', renderLink = anchor, className, ...rest }: BreadcrumbProps) {
  if (!items.length) return null;
  return (
    <nav {...rest} className={cx('gf-breadcrumb', className)} aria-label={label}>
      <ol className="gf-breadcrumb__list" role="list">
        {items.map((item, i) => {
          const current = i === items.length - 1;
          return (
            <li key={i} className="gf-breadcrumb__item">
              {!current && item.href !== undefined ? (
                renderLink({ className: 'gf-breadcrumb__link', href: item.href, children: item.label })
              ) : (
                <span className="gf-breadcrumb__text" aria-current={current ? 'page' : undefined}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
