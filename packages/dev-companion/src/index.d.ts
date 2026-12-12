import type { Server } from 'node:http';
import type { DevConfig, DevService, GitSummary, ServiceStatus, TestClient, DevTestClientsConfig } from './config.js';
export * from './config.js';

export declare const CONFIG_FILE: 'gemsforge.dev.json';
export declare function loadDevConfig(root: string): DevConfig;
export declare function readLocalClients(root: string, testClients: DevTestClientsConfig | null): { clients: TestClient[]; error: string | null };

export declare function isListening(port: number, timeoutMs?: number): Promise<boolean>;
export declare class ServiceManager {
  constructor(options: {
    services: readonly DevService[]; root: string; env?: Record<string, string>;
    onOutput?: (id: string, line: string) => void; onEvent?: (id: string, event: string) => void;
    spawn?: unknown; fetch?: typeof fetch; platform?: string;
    findHolder?: typeof findPortHolder; endHolder?: typeof endPortHolder; listening?: (port: number) => Promise<boolean>;
  });
  ids(): string[];
  start(id: string): Promise<void>;
  stop(id: string): Promise<void>;
  restart(id: string): Promise<void>;
  startAll(): Promise<void>;
  stopAll(): Promise<void>;
  describe(now?: number): Promise<ServiceStatus[]>;
  /** Ends a stray process (not started by the console) that holds this service's port; `pid` must still be its listener. */
  endPortHolder(id: string, pid: number): Promise<{ ok: true } | { ok: false; status: number; error: string }>;
}
export interface PortHolder { pid: number; name: string; pgid: number | null }
/** Finds the process listening on a TCP port (lsof, then ss on Linux; netstat and tasklist on Windows). */
export declare function findPortHolder(port: number, options?: { platform?: string; run?: (file: string, args: string[]) => Promise<string | null> }): Promise<PortHolder | null>;
/** Ends one PID (SIGTERM, then SIGKILL; taskkill /F on Windows) and resolves true once the port is free. */
export declare function endPortHolder(pid: number, port: number, options?: { platform?: string; kill?: (pid: number, signal: string) => void; run?: (file: string, args: string[]) => Promise<string | null>; listening?: (port: number) => Promise<boolean>; graceMs?: number }): Promise<boolean>;
export declare class GitStatus {
  constructor(options: { root: string; config: { remote: string; compare: readonly string[] }; run?: (root: string, args: string[], timeout?: number) => Promise<string> });
  summary(now?: number): Promise<GitSummary>;
  fetch(): Promise<void>;
}
export declare function overallHealth(services: ServiceStatus[]): { state: string; detail: string };
export declare function createControlServer(options: {
  config: DevConfig; token: string; services: ServiceManager; git: GitStatus | null;
  clients?: TestClient[]; clientsError?: string | null; fetch?: typeof fetch;
}): Server;
export declare function startDevCompanion(options: {
  root: string; config?: DevConfig; controlPort?: number; log?: (line: string) => void; startServices?: boolean;
}): Promise<{ config: DevConfig; services: ServiceManager; git: GitStatus | null; server: Server; token: string; stop(): Promise<void> }>;
