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
  });
  ids(): string[];
  start(id: string): Promise<void>;
  stop(id: string): Promise<void>;
  restart(id: string): Promise<void>;
  startAll(): Promise<void>;
  stopAll(): Promise<void>;
  describe(now?: number): Promise<ServiceStatus[]>;
}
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
