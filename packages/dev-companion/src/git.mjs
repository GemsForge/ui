// Read-only git status for the dev console (GemsForge/ui#80). Every command and argument is fixed here or
// comes from the validated config; nothing from a request is passed to git.
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const CACHE_MS = 5000;

function runGit(root, args, timeout = 5000) {
  return new Promise((done, fail) => {
    execFile('git', args, { cwd: root, timeout, maxBuffer: 1024 * 1024, windowsHide: true }, (error, stdout) => {
      if (error) fail(error); else done(stdout.trim());
    });
  });
}

/**
 * Reports branch, uncommitted file count, last commit, and ahead/behind counts against the release
 * branches (decision 0002: story branch -> staging -> master). Results are cached for a few seconds so
 * the console's polling doesn't run git every two seconds.
 */
export class GitStatus {
  /**
   * @param {object} options
   * @param {string} options.root Repository root.
   * @param {{ remote: string, compare: readonly string[] }} options.config From `config.git`.
   * @param {(root: string, args: string[], timeout?: number) => Promise<string>} [options.run] Test seam.
   */
  constructor({ root, config, run = runGit }) {
    this.root = root;
    this.config = config;
    this.run = run;
    this.cached = null;
    this.cachedAt = 0;
  }

  /** @returns {Promise<import('./config.d.ts').GitSummary>} */
  async summary(now = Date.now()) {
    if (this.cached && now - this.cachedAt < CACHE_MS) return this.cached;
    this.cached = await this.#read();
    this.cachedAt = now;
    return this.cached;
  }

  async #read() {
    try {
      const branch = await this.run(this.root, ['rev-parse', '--abbrev-ref', 'HEAD']);
      const [sha = '', subject = '', committedAt = ''] = (await this.run(this.root, ['log', '-1', '--format=%h%x00%s%x00%cI'])).split('\0');
      const porcelain = await this.run(this.root, ['status', '--porcelain=v1']);
      const compare = [];
      for (const ref of this.config.compare) {
        const remoteRef = `${this.config.remote}/${ref}`;
        try {
          await this.run(this.root, ['rev-parse', '--verify', '--quiet', `refs/remotes/${remoteRef}`]);
          const [ahead, behind] = (await this.run(this.root, ['rev-list', '--left-right', '--count', `HEAD...refs/remotes/${remoteRef}`])).split(/\s+/).map(Number);
          compare.push({ ref: remoteRef, ahead, behind, known: true });
        } catch {
          compare.push({ ref: remoteRef, ahead: null, behind: null, known: false });
        }
      }
      let fetchedAt = null;
      try {
        const fetchHead = await this.run(this.root, ['rev-parse', '--git-path', 'FETCH_HEAD']);
        fetchedAt = (await stat(resolve(this.root, fetchHead))).mtime.toISOString();
      } catch { /* never fetched */ }
      return {
        available: true,
        branch: branch === 'HEAD' ? '(detached)' : branch,
        dirtyFiles: porcelain ? porcelain.split('\n').length : 0,
        commit: sha ? { sha, subject: subject.slice(0, 120), committedAt } : null,
        compare,
        fetchedAt,
      };
    } catch {
      return { available: false, branch: null, dirtyFiles: null, commit: null, compare: [], fetchedAt: null };
    }
  }

  /** Fetches only the compared release branches from the configured remote. */
  async fetch() {
    await this.run(this.root, ['fetch', '--quiet', '--no-tags', this.config.remote, ...this.config.compare.map((ref) => `refs/heads/${ref}:refs/remotes/${this.config.remote}/${ref}`)], 30000);
    this.cached = null;
  }
}
