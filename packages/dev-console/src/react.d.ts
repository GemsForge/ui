import type { DevSessionDetail } from './index.js';

export interface DevConsoleProps {
  /** Route prefix the app's server answers, for example `/__aura_dev`. Default `/__gf_dev`. */
  prefix?: string;
  /** Poll interval in milliseconds (minimum 1000, default 2000). */
  pollInterval?: number;
  isSignedIn?: () => boolean;
  onSession?: (detail: DevSessionDetail) => void;
}
export declare function DevConsole(props: DevConsoleProps): unknown;
