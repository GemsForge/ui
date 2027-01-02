// AppLogo (GemsForge/ui#301). Contract: contracts/AppLogo.contract.json. An app's real logo in place of its name, on
// a light tile so every brand color shows in dark mode. Styled by @gemsforge/tokens .gf-app-logo.
import { cx } from '../../internal/cx.js';
import { APP_LOGOS, type AppLogoName } from './logos.js';

export type { AppLogoName };

export interface AppLogoProps {
  /** A built-in app. Any other value shows as a word, since there is no logo to know it by. */
  app: AppLogoName | (string & {});
  /** The name screen readers and the tooltip give. Defaults to the app's name. */
  label?: string;
  className?: string;
}

/** The logo of an app a thing came from or connects to. */
export function AppLogo({ app, label, className }: AppLogoProps) {
  const logo = Object.hasOwn(APP_LOGOS, app) ? APP_LOGOS[app as AppLogoName] : null;
  if (!logo) return <span className={className}>{label ?? app}</span>;
  const name = label ?? logo.name;
  return (
    <span className={cx('gf-app-logo', className)} role="img" aria-label={name} title={name}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={logo.path} fill={logo.color} />
      </svg>
    </span>
  );
}
