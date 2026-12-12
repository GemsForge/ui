import type { DevConfig } from './config.js';
export { DevConfigError } from './config.js';

export type HostedEnv = Record<string, unknown>;
export type HostedHandler = (context: { request: Request; env: HostedEnv }) => Promise<Response>;

export declare function isHostedConsoleEnabled(config: DevConfig, env: HostedEnv): boolean;
export declare function createHostedConsole(options: {
  /** The app's parsed gemsforge.dev.json. */
  config: unknown;
  /** Reaches the app's API with any server-side credentials; `path` comes from the config, never the request. */
  callApi: (env: HostedEnv, path: string, init: RequestInit) => Promise<Response>;
}): { status: HostedHandler; testClients: HostedHandler; testLogin: HostedHandler };
