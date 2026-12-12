// Finds and ends a stray process that holds a configured service port (GemsForge/ui#80): a dev server left
// running by an earlier run or another terminal. Only the port's current listener can be ended, and only on a
// port from the committed config; a browser never names an arbitrary PID. Commands are fixed argument lists.
import { execFile } from 'node:child_process';
import { isListening } from './services.mjs';

const LOOKUP_TIMEOUT_MS = 3000;
const END_GRACE_MS = 3000;
const POLL_MS = 100;

/** Runs a fixed command and resolves its stdout, or null when the tool is missing or fails. */
export function runCommand(file, args) {
  return new Promise((done) => {
    execFile(file, args, { timeout: LOOKUP_TIMEOUT_MS, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      // lsof exits 1 when nothing matches; its output is still the answer (empty).
      done(error && !stdout ? null : String(stdout));
    });
  });
}

/**
 * Parses `lsof -nP -iTCP:<port> -sTCP:LISTEN -Fpcg` output: one `p<pid>`, `g<pgid>`, `c<command>` group per process.
 * @returns {{ pid: number, name: string, pgid: number | null }[]}
 */
export function parseLsof(text) {
  const found = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const field = line[0];
    const value = line.slice(1);
    if (field === 'p') { current = { pid: Number(value), name: '', pgid: null }; found.push(current); }
    else if (current && field === 'c') current.name = value;
    else if (current && field === 'g') current.pgid = Number(value);
  }
  return found.filter((item) => Number.isInteger(item.pid) && item.pid > 0);
}

/**
 * Parses `ss -ltnpH` output, keeping listeners on the port: `users:(("node",pid=123,fd=20))`.
 * @returns {{ pid: number, name: string, pgid: null }[]}
 */
export function parseSs(text, port) {
  const found = [];
  for (const line of text.split(/\r?\n/)) {
    const columns = line.trim().split(/\s+/);
    const local = columns[3] ?? '';
    if (!local.endsWith(`:${port}`)) continue;
    for (const match of line.matchAll(/\("([^"]*)",pid=(\d+)/g)) found.push({ pid: Number(match[2]), name: match[1], pgid: null });
  }
  return found;
}

/**
 * Parses Windows `netstat -ano -p TCP` output, keeping LISTENING rows on the port.
 * @returns {number[]} Listener PIDs.
 */
export function parseNetstat(text, port) {
  const pids = [];
  for (const line of text.split(/\r?\n/)) {
    const columns = line.trim().split(/\s+/);
    if (columns[0] !== 'TCP' || columns[3] !== 'LISTENING' || !columns[1]?.endsWith(`:${port}`)) continue;
    const pid = Number(columns[4]);
    if (Number.isInteger(pid) && pid > 0) pids.push(pid);
  }
  return pids;
}

/** Parses one row of Windows `tasklist /FI "PID eq n" /FO CSV /NH`: `"node.exe","1234",...`. */
export function parseTasklist(text) {
  const match = /^"([^"]+)","(\d+)"/m.exec(text);
  return match ? match[1] : '';
}

/**
 * Finds the process listening on a loopback TCP port.
 * @param {number} port
 * @param {{ platform?: string, run?: typeof runCommand }} [options] Test seams.
 * @returns {Promise<{ pid: number, name: string, pgid: number | null } | null>} Null when nothing listens or no tool can tell.
 */
export async function findPortHolder(port, { platform = process.platform, run = runCommand } = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (platform === 'win32') {
    const netstat = await run('netstat', ['-ano', '-p', 'TCP']);
    const pid = netstat ? parseNetstat(netstat, port)[0] : undefined;
    if (!pid) return null;
    const tasklist = await run('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH']);
    return { pid, name: tasklist ? parseTasklist(tasklist) : '', pgid: null };
  }
  const lsof = await run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpcg']);
  if (lsof !== null) return parseLsof(lsof)[0] ?? null;
  if (platform === 'linux') {
    const ss = await run('ss', ['-ltnpH']);
    if (ss !== null) return parseSs(ss, port)[0] ?? null;
  }
  return null;
}

/**
 * Ends one process by PID: SIGTERM, then SIGKILL after a grace period if the port still listens
 * (Windows: `taskkill /F`). Resolves true once the port is free.
 * @param {number} pid
 * @param {number} port
 * @param {{ platform?: string, kill?: typeof process.kill, run?: typeof runCommand, listening?: typeof isListening, graceMs?: number }} [options] Test seams.
 */
export async function endPortHolder(pid, port, { platform = process.platform, kill = process.kill.bind(process), run = runCommand, listening = isListening, graceMs = END_GRACE_MS } = {}) {
  const waitFree = async (ms) => {
    for (const deadline = Date.now() + ms; Date.now() < deadline;) {
      if (!(await listening(port))) return true;
      await new Promise((done) => setTimeout(done, POLL_MS));
    }
    return !(await listening(port));
  };
  if (platform === 'win32') {
    await run('taskkill', ['/PID', String(pid), '/F']);
    return waitFree(graceMs);
  }
  try { kill(pid, 'SIGTERM'); } catch { /* already gone */ }
  if (await waitFree(graceMs)) return true;
  try { kill(pid, 'SIGKILL'); } catch { /* already gone */ }
  return waitFree(1000);
}
