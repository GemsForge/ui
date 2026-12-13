/** A service the companion starts, from `gemsforge.dev.json`. */
export interface DevService {
  readonly id: string;
  readonly label: string;
  /** Program and arguments, never run through a shell on macOS or Linux. */
  readonly command: readonly string[];
  /** Working directory relative to the repository root. */
  readonly cwd: string;
  readonly env: Readonly<Record<string, string>>;
  readonly port: number | null;
  /** Health path on `http://127.0.0.1:<port>`; ready when it answers 2xx. */
  readonly health: string | null;
  /** True for the dev server that serves the page; its origin is the only one allowed to call the companion. */
  readonly origin: boolean;
}

export interface DevTestClientsConfig {
  readonly service: string;
  readonly loginPath: string;
  readonly tokenField: string;
  readonly localFile: string;
  readonly hostedSecret: string;
  readonly count: number | null;
  readonly emailDomains: readonly string[];
}

/** A validated, fully defaulted `gemsforge.dev.json`. */
export interface DevConfig {
  readonly app: string;
  readonly environment: string;
  readonly controlPort: number;
  readonly routePrefix: string;
  readonly services: readonly DevService[];
  readonly git: { readonly remote: string; readonly compare: readonly string[] } | null;
  readonly testClients: DevTestClientsConfig | null;
  readonly hosted: { readonly envVar: string; readonly allow: readonly string[]; readonly flagVar: string; readonly healthPath: string };
}

export type ServiceState = 'stopped' | 'starting' | 'ready' | 'stopping' | 'failed';

/** One row of the console's services table. */
export interface ServiceStatus {
  id: string;
  label: string;
  state: ServiceState;
  pid: number | null;
  port: number | null;
  origin: boolean;
  uptimeSeconds: number | null;
  restarts: number;
  exitCode: number | null;
  /** Set when the service is not running from the console but its port has a listener (a stray process). */
  portHolder: { pid: number | null; name: string | null } | null;
}

export interface GitSummary {
  available: boolean;
  branch: string | null;
  dirtyFiles: number | null;
  commit: { sha: string; subject: string; committedAt: string } | null;
  compare: { ref: string; ahead: number | null; behind: number | null; known: boolean }[];
  fetchedAt: string | null;
}

export interface TestClient { id: string; label: string; email: string; password: string }

export declare class DevConfigError extends Error {}
export declare const DEFAULTS: Readonly<Record<string, unknown>>;
export declare function validateDevConfig(raw: unknown): DevConfig;
export declare function validateTestClients(raw: unknown, rules: { count: number | null; emailDomains: readonly string[] }): TestClient[];
export declare function publicClient(client: TestClient): { id: string; label: string };
