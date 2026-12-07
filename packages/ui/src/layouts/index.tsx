// Page layouts (GemsForge/ui#10): decided structures for common screens, built from tokens. ListDetail,
// Dashboard, Focus (#17) and Settings go inside AppShell's main; Auth and FirstRun are whole pages with their own skip
// link and landmarks. All widths come from --layout-* and switch at 900px (--bp-md).
import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx.js';

type Div = Omit<HTMLAttributes<HTMLDivElement>, 'title'>;

/** A page heading with actions beside it; the h1 of a page inside AppShell. */
export function PageHeader({ title, lead, actions, className, ...rest }: Div & { title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div {...rest} className={cx('gf-page-head', className)}>
      <div className="gf-page-head__text">
        <h1 className="gf-page-head__title">{title}</h1>
        {lead && <p className="gf-lead">{lead}</p>}
      </div>
      {actions && <div className="gf-cluster">{actions}</div>}
    </div>
  );
}

export interface ListDetailLayoutProps extends Div {
  title?: ReactNode;
  actions?: ReactNode;
  /** The list pane: usually a heading and a list of links or rows. */
  list: ReactNode;
  /** The detail pane for the chosen item. */
  detail: ReactNode;
  listLabel?: string;
  detailLabel?: string;
  /** Below 900px only one pane shows: the detail when true, else the list. */
  showDetail?: boolean;
  /** Shown above the detail below 900px, to go back to the list. */
  back?: ReactNode;
}

/** A list beside the chosen item's detail; one pane at a time on a phone. */
export function ListDetailLayout({ title, actions, list, detail, listLabel = 'List', detailLabel = 'Details', showDetail = false, back, className, ...rest }: ListDetailLayoutProps) {
  return (
    <div {...rest} className={cx('gf-stack', className)}>
      {title && <PageHeader title={title} actions={actions} />}
      <div className="gf-list-detail" data-view={showDetail ? 'detail' : 'list'}>
        <section className="gf-list-detail__list" aria-label={listLabel}>
          {list}
        </section>
        <section className="gf-list-detail__detail" aria-label={detailLabel}>
          {back && <div className="gf-list-detail__back">{back}</div>}
          {detail}
        </section>
      </div>
    </div>
  );
}

export interface DashboardLayoutProps extends Div {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** Key figures in a row of cards. */
  metrics?: ReactNode;
  /** The panels below. */
  children: ReactNode;
}

/** A page title, a row of key figures, then panels in a responsive grid. */
export function DashboardLayout({ title, lead, actions, metrics, children, className, ...rest }: DashboardLayoutProps) {
  return (
    <div {...rest} className={cx('gf-stack', className)}>
      <PageHeader title={title} lead={lead} actions={actions} />
      {metrics && <div className="gf-grid">{metrics}</div>}
      <div className="gf-grid">{children}</div>
    </div>
  );
}

export interface FocusLayoutProps extends Div {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** The slim rail: what supports the main object (terms, progress, other ways in). */
  rail?: ReactNode;
  /** Names the rail's complementary landmark. */
  railLabel?: string;
  /** The one main object of the page. */
  children: ReactNode;
}

/**
 * One main object with a slim rail beside it from 900px and below it on a phone (GemsForge/ui#17). Use it
 * when one thing leads the page; for a row of equal panels use DashboardLayout.
 */
export function FocusLayout({ title, lead, actions, rail, railLabel = 'Related', children, className, ...rest }: FocusLayoutProps) {
  return (
    <div {...rest} className={cx('gf-stack', className)}>
      <PageHeader title={title} lead={lead} actions={actions} />
      <div className="gf-focus">
        <div className="gf-focus__main">{children}</div>
        {rail && (
          <aside className="gf-focus__rail gf-stack" aria-label={railLabel}>
            {rail}
          </aside>
        )}
      </div>
    </div>
  );
}

export interface SettingsLayoutProps extends Div {
  title: ReactNode;
  /** Section links: in-page anchors or routes. */
  sections: { href: string; label: string; current?: boolean }[];
  sectionsLabel?: string;
  children: ReactNode;
}

/** Settings sections beside their content, with a readable line length; sections on top on a phone. */
export function SettingsLayout({ title, sections, sectionsLabel = 'Settings sections', children, className, ...rest }: SettingsLayoutProps) {
  return (
    <div {...rest} className={cx('gf-stack', className)}>
      <PageHeader title={title} />
      <div className="gf-settings">
        <nav className="gf-settings__nav" aria-label={sectionsLabel}>
          <ul className="gf-nav">
            {sections.map((s) => (
              <li key={s.href}>
                <a className="gf-nav-link" href={s.href} aria-current={s.current ? 'page' : undefined}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="gf-settings__content">{children}</div>
      </div>
    </div>
  );
}

interface PageProps extends Div {
  /** The product name or logo, in the header. */
  brand: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  skipLabel?: string;
  mainId?: string;
  children: ReactNode;
}

export interface AuthLayoutProps extends PageProps {
  /** Under the panel: "New here? Create an account", legal links. */
  footer?: ReactNode;
}

/** A whole page for sign-in and sign-up: one narrow panel in the middle. */
export function AuthLayout({ brand, title, lead, footer, skipLabel = 'Skip to main content', mainId = 'main', children, className, ...rest }: AuthLayoutProps) {
  return (
    <div {...rest} className={cx('gf-auth', className)}>
      <a className="gf-skip" href={`#${mainId}`}>
        {skipLabel}
      </a>
      <header className="gf-auth__header">{brand}</header>
      <main className="gf-auth__main" id={mainId} tabIndex={-1}>
        <div className="gf-card gf-auth__panel">
          <h1 className="gf-auth__title">{title}</h1>
          {lead && <p className="gf-hint">{lead}</p>}
          {children}
        </div>
      </main>
      {footer && <footer className="gf-auth__footer">{footer}</footer>}
    </div>
  );
}

export interface FirstRunLayoutProps extends PageProps {
  /** Step names, in order. */
  steps: string[];
  /** Zero-based index of the current step. */
  current: number;
  /** The buttons: Back, Skip, Continue (main action last). */
  actions?: ReactNode;
}

/** A whole page for setup after sign-up: the steps, then one step's content and its buttons. */
export function FirstRunLayout({ brand, title, lead, steps, current, actions, skipLabel = 'Skip to main content', mainId = 'main', children, className, ...rest }: FirstRunLayoutProps) {
  const stepsId = useId();
  const at = Math.min(Math.max(current, 0), steps.length - 1);
  return (
    <div {...rest} className={cx('gf-auth', className)}>
      <a className="gf-skip" href={`#${mainId}`}>
        {skipLabel}
      </a>
      <header className="gf-auth__header">{brand}</header>
      <main className="gf-auth__main" id={mainId} tabIndex={-1}>
        <div className="gf-auth__panel gf-stack">
          <div className="gf-steps-wrap" role="group" aria-labelledby={stepsId}>
            <p className="gf-kicker" id={stepsId}>
              Step {at + 1} of {steps.length}
            </p>
            <ol className="gf-steps">
              {steps.map((step, i) => (
                <li key={step} className="gf-steps__item" aria-current={i === at ? 'step' : undefined} data-done={i < at || undefined}>
                  <span className="gf-steps__label">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="gf-card">
            <h1 className="gf-auth__title">{title}</h1>
            {lead && <p className="gf-hint">{lead}</p>}
            {children}
            {actions && <div className="gf-form-actions">{actions}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}
