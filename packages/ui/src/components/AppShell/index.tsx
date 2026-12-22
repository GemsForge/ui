// AppShell (GemsForge/ui#10). Contract: contracts/AppShell.contract.json. Skip link, header (banner), one
// main navigation and main. The navigation is a sidebar from 900px (--bp-md) and a bottom tab bar below,
// from the same markup, so the focus order is the same at every width. Styled by @gemsforge/tokens .gf-shell.
import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface AppShellNavItem {
  href: string;
  label: string;
  /** A small decorative icon, shown above the label in the tab bar and before it in the sidebar. */
  icon?: ReactNode;
  /** The current page: gets aria-current="page". */
  current?: boolean;
}

export type AppShellLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  brand: ReactNode;
  actions?: ReactNode;
  nav: AppShellNavItem[];
  navLabel?: string;
  skipLabel?: string;
  mainId?: string;
  /** A full-width band at the top of main, edge to edge beside the navigation: BannerHeader variant featured. */
  banner?: ReactNode;
  /** Renders a link with a client router; spread the props. Defaults to <a>. */
  renderLink?: (props: AppShellLinkProps) => ReactNode;
  children: ReactNode;
}

const anchor = (props: AppShellLinkProps) => <a {...props} />;

/** The frame of a signed-in app. */
export function AppShell({
  brand,
  actions,
  nav,
  navLabel = 'Main',
  skipLabel = 'Skip to main content',
  mainId = 'main',
  renderLink = anchor,
  banner,
  className,
  children,
  ...rest
}: AppShellProps) {
  return (
    <div {...rest} className={cx('gf-shell', className)}>
      <a className="gf-skip" href={`#${mainId}`}>
        {skipLabel}
      </a>
      <header className="gf-shell__header">
        <div className="gf-shell__brand">{brand}</div>
        {actions ? <div className="gf-shell__actions">{actions}</div> : null}
      </header>
      <nav className="gf-shell__nav" aria-label={navLabel}>
        <ul className="gf-nav">
          {nav.map((item) => (
            <li key={item.href}>
              {renderLink({
                href: item.href,
                className: 'gf-nav-link',
                'aria-current': item.current ? 'page' : undefined,
                children: (
                  <>
                    {item.icon && (
                      <span className="gf-shell__icon" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span>{item.label}</span>
                  </>
                ),
              })}
            </li>
          ))}
        </ul>
      </nav>
      <main className="gf-shell__main" id={mainId} tabIndex={-1}>
        {banner ? <div className="gf-shell__banner">{banner}</div> : null}
        {children}
      </main>
    </div>
  );
}
