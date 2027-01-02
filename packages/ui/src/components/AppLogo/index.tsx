// AppLogo (GemsForge/ui#301). Contract: contracts/AppLogo.contract.json. An app's real logo beside its name, on a
// light tile so every brand color shows in dark mode. Styled by @gemsforge/tokens .gf-app-logo.
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';
import { APP_LOGOS, type AppLogoName } from './logos.js';

export type { AppLogoName };

export interface AppLogoProps {
  /** A built-in app. Any other value shows a plug icon and the value as its name. */
  app: AppLogoName | (string & {});
  /** The words beside the logo. Defaults to the app's name. */
  label?: string;
  /** Hide the words; the logo then carries the name. */
  labelHidden?: boolean;
  className?: string;
}

/** The logo and name of an app a thing came from or connects to. */
export function AppLogo({ app, label, labelHidden = false, className }: AppLogoProps) {
  const logo = Object.hasOwn(APP_LOGOS, app) ? APP_LOGOS[app as AppLogoName] : null;
  return (
    <span className={cx('gf-app-logo', className)}>
      <span className="gf-app-logo__tile" aria-hidden="true">
        {logo ? (
          <svg viewBox="0 0 24 24" focusable="false">
            <path d={logo.path} fill={logo.color} />
          </svg>
        ) : (
          <DashIcon name="plug" />
        )}
      </span>
      <span className={labelHidden ? 'gf-visually-hidden' : undefined}>{label ?? logo?.name ?? app}</span>
    </span>
  );
}
