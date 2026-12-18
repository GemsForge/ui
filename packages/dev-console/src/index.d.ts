/** Detail of the `gf-dev-session` event fired after a synthetic test-client sign-in. */
export interface DevSessionDetail {
  /** The app's own session token, returned by its ordinary login route. Never a password. */
  token: string;
  client: { id: string; label: string };
}

/** The `<gf-dev-console>` element. */
export declare class GfDevConsole extends HTMLElement {
  /**
   * Set by the app; when it returns true, switching test client asks for confirmation first. Once set, a
   * check that returns false also clears the remembered active client ("Signed in as …", #141), so it should
   * return true by the time the app's `gf-dev-session` handler returns.
   */
  isSignedIn: () => boolean;
  readonly prefix: string;
  readonly pollInterval: number;
  /** Fetches the latest status now. */
  refresh(): Promise<void>;
}

export declare const TAG_NAME: 'gf-dev-console';
export declare function defineDevConsole(registry?: CustomElementRegistry): void;
export declare function formatUptime(seconds: number | null | undefined): string;
export declare function driftTone(entry: { ahead: number | null; behind: number | null; known: boolean }): 'warn' | 'ok' | 'neutral';
export declare function describeFetched(fetchedAt: string | null, now?: number): { text: string; tone: 'warn' | 'neutral' };
export declare function describeDrift(entry: { ref: string; ahead: number | null; behind: number | null; known: boolean }): string;

declare global {
  interface HTMLElementTagNameMap { 'gf-dev-console': GfDevConsole }
  interface HTMLElementEventMap { 'gf-dev-session': CustomEvent<DevSessionDetail> }
}
