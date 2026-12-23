'use client';
// AppShell (GemsForge/ui#10, #130). Contract: contracts/AppShell.contract.json. Skip link, header (banner), one
// main navigation and main. Default variant: the navigation is a sidebar from 900px (--bp-md) and a bottom tab bar
// below, from the same markup, so the focus order is the same at every width. Sections variant (#130): for apps with
// many destinations in groups; a sticky top bar with a Menu button that opens the navigation as a drawer below
// 900px (owner decision, 23 Dec 2026, #130), a page-actions slot pages fill with AppShellActions, and an optional
// full-screen mode (any variant) that hides the navigation until a button or Esc brings it back.
// Styled by @gemsforge/tokens .gf-shell.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../../internal/cx.js';

export interface AppShellNavItem {
  href: string;
  label: string;
  /** A small decorative icon, shown above the label in the tab bar and before it in the sidebar. */
  icon?: ReactNode;
  /** The current page: gets aria-current="page". */
  current?: boolean;
}

/** A heading with the destinations under it (#130). */
export interface AppShellNavGroup {
  label: string;
  items: AppShellNavItem[];
}

export type AppShellLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export type AppShellVariant = 'default' | 'sections';

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  brand: ReactNode;
  actions?: ReactNode;
  /** The destinations: a flat list (tab bar on a phone), or groups under headings (sections variant). */
  nav: AppShellNavItem[] | AppShellNavGroup[];
  navLabel?: string;
  /**
   * default: sidebar, and a bottom tab bar on a phone (up to five items). sections: sticky top bar, grouped
   * sidebar, and a Menu drawer on a phone. Defaults to sections for grouped nav or more than five items.
   */
  variant?: AppShellVariant;
  /** The Menu button's text (sections variant, below 900px). */
  menuLabel?: string;
  /** The drawer's close button's accessible name. */
  closeMenuLabel?: string;
  /** Full screen: the navigation is hidden. Controlled when given; otherwise starts at defaultFullScreen. */
  fullScreen?: boolean;
  defaultFullScreen?: boolean;
  /** Called with the new value when the toggle or Esc changes full screen. */
  onFullScreenChange?: (fullScreen: boolean) => void;
  /** Shows a toggle button at the end of the header that hides and restores the navigation. */
  fullScreenToggle?: boolean;
  /** The toggle's text; it is a toggle button, so aria-pressed says whether full screen is on. */
  fullScreenLabel?: string;
  skipLabel?: string;
  mainId?: string;
  /** A full-width band at the top of main, edge to edge beside the navigation: BannerHeader variant featured. */
  banner?: ReactNode;
  /** Renders a link with a client router; spread the props. Defaults to <a>. */
  renderLink?: (props: AppShellLinkProps) => ReactNode;
  children: ReactNode;
}

const anchor = (props: AppShellLinkProps) => <a {...props} />;
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const isGroups = (nav: AppShellProps['nav']): nav is AppShellNavGroup[] => nav.length > 0 && 'items' in nav[0]!;

/** Where AppShellActions renders: the page-actions slot in the frame's top bar. */
const ActionsSlot = createContext<HTMLElement | null>(null);

/**
 * A page's own actions (Save, Publish, History), rendered from anywhere inside AppShell into the page-actions slot
 * in the frame's top bar, which stays visible while the page scrolls (#130). Renders nothing outside an AppShell
 * and before the frame has mounted (server render).
 */
export function AppShellActions({ children }: { children: ReactNode }) {
  const slot = useContext(ActionsSlot);
  return slot ? createPortal(children, slot) : null;
}

const svg = (d: string) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
);
const MENU = 'M3 5h14M3 10h14M3 15h14';
const CLOSE = 'M5 5l10 10M15 5L5 15';
const EXPAND = 'M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5';

/** The frame of a signed-in app. */
export function AppShell({
  brand,
  actions,
  nav,
  navLabel = 'Main',
  variant,
  menuLabel = 'Menu',
  closeMenuLabel = 'Close menu',
  fullScreen: fullScreenProp,
  defaultFullScreen = false,
  onFullScreenChange,
  fullScreenToggle = false,
  fullScreenLabel = 'Full screen',
  skipLabel = 'Skip to main content',
  mainId = 'main',
  renderLink = anchor,
  banner,
  className,
  children,
  ...rest
}: AppShellProps) {
  const groups = isGroups(nav) ? nav : null;
  const items = groups ? null : (nav as AppShellNavItem[]);
  const kind: AppShellVariant = variant ?? (groups || (items && items.length > 5) ? 'sections' : 'default');
  const sections = kind === 'sections';
  const id = useId();
  const navId = `${id}nav`;

  const [ownFullScreen, setOwnFullScreen] = useState(defaultFullScreen);
  const fullScreen = fullScreenProp ?? ownFullScreen;
  const setFullScreen = useCallback(
    (next: boolean) => {
      if (fullScreenProp === undefined) setOwnFullScreen(next);
      onFullScreenChange?.(next);
    },
    [fullScreenProp, onFullScreenChange],
  );

  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  // Opening the drawer moves focus into it; closing it with Esc or its close button returns focus to Menu.
  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  // Esc leaves full screen (after anything inside, such as a dialog, has had the chance to handle it).
  useEffect(() => {
    if (!fullScreen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setFullScreen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [fullScreen, setFullScreen]);

  // Hiding the navigation must not drop focus: if it was inside, move it to main. A layout effect, so it runs
  // before the browser blurs the hidden link.
  useIsoLayoutEffect(() => {
    if (fullScreen && navRef.current?.contains(document.activeElement)) mainRef.current?.focus();
    if (fullScreen) setOpen(false);
  }, [fullScreen]);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) menuButton.current?.focus();
  };
  const onNavKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      close(true);
    }
  };
  // Tabbing out of the open drawer closes it, so focus never sits on content the drawer covers.
  const onNavBlur = (event: FocusEvent<HTMLElement>) => {
    if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  };

  const link = (item: AppShellNavItem) => (
    <li key={item.href}>
      {renderLink({
        href: item.href,
        className: 'gf-nav-link',
        'aria-current': item.current ? 'page' : undefined,
        onClick: open ? () => setOpen(false) : undefined,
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
  );

  return (
    <div
      {...rest}
      className={cx('gf-shell', sections && 'gf-shell--sections', fullScreen && 'gf-shell--full', className)}
      data-menu={sections ? (open ? 'open' : 'closed') : undefined}
    >
      <a className="gf-skip" href={`#${mainId}`}>
        {skipLabel}
      </a>
      <header className="gf-shell__header">
        {sections && !fullScreen ? (
          <button
            ref={menuButton}
            type="button"
            className="gf-btn gf-btn--ghost gf-shell__menu"
            aria-expanded={open}
            aria-controls={navId}
            onClick={() => (open ? close(false) : setOpen(true))}
          >
            {svg(MENU)}
            {menuLabel}
          </button>
        ) : null}
        <div className="gf-shell__brand">{brand}</div>
        {sections ? <div className="gf-shell__page-actions" ref={setSlot} /> : null}
        {actions || fullScreenToggle ? (
          <div className="gf-shell__actions">
            {actions || null}
            {fullScreenToggle ? (
              <button type="button" className="gf-btn gf-btn--ghost gf-shell__full" aria-pressed={fullScreen} onClick={() => setFullScreen(!fullScreen)}>
                {svg(EXPAND)}
                {fullScreenLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </header>
      {sections && open ? <div className="gf-shell__scrim" aria-hidden="true" onClick={() => close(false)} /> : null}
      <nav ref={navRef} id={navId} className="gf-shell__nav" aria-label={navLabel} hidden={fullScreen || undefined} onKeyDown={sections ? onNavKeyDown : undefined} onBlur={sections ? onNavBlur : undefined}>
        {sections ? (
          <button ref={closeButton} type="button" className="gf-btn gf-btn--ghost gf-shell__close" aria-label={closeMenuLabel} onClick={() => close(true)}>
            {svg(CLOSE)}
          </button>
        ) : null}
        {groups ? (
          groups.map((group, i) => (
            <div key={group.label} className="gf-shell__group" role="group" aria-labelledby={`${id}g${i}`}>
              <p className="gf-shell__heading" id={`${id}g${i}`}>
                {group.label}
              </p>
              <ul className="gf-nav">{group.items.map(link)}</ul>
            </div>
          ))
        ) : (
          <ul className="gf-nav">{items!.map(link)}</ul>
        )}
      </nav>
      <main ref={mainRef} className="gf-shell__main" id={mainId} tabIndex={-1}>
        <ActionsSlot.Provider value={slot}>
          {banner ? <div className="gf-shell__banner">{banner}</div> : null}
          {children}
        </ActionsSlot.Provider>
      </main>
    </div>
  );
}
