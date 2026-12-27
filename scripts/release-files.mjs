// Prepares the files of each GitHub release (GemsForge/ui#212). The release workflow runs it right after
// publishing, with the new tags:
//
//   node scripts/release-files.mjs <output folder> @gemsforge/tokens@0.9.0 [more tags]
//
// For each tag it writes three files, named the way `npm pack` names the package:
//   gemsforge-tokens-0.9.0.tgz          the published package, downloaded back from the registry
//   gemsforge-tokens-0.9.0.tgz.sha256   its checksum, as `sha256sum` prints it
//   gemsforge-tokens-0.9.0.md           that version's section of the changelog, for the release text
//
// GemsForge/.github `package-update.yml` reads the first two from the release. Keep the names.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Splits "@gemsforge/tokens@0.9.0" into its name, its version and the file name `npm pack` uses. */
export function parseTag(tag) {
  const [, scope, name, version] = /^@([a-z0-9-]+)\/([a-z0-9-]+)@([0-9A-Za-z.+-]+)$/.exec(tag) ?? [];
  if (!version) throw new Error(`Unexpected tag name: ${tag}`);
  return { name: `@${scope}/${name}`, version, base: `${scope}-${name}-${version}` };
}

/** One version's section of a changelog, without its heading. */
export function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.indexOf(`## ${version}`);
  if (start < 0) throw new Error(`The changelog has no "## ${version}" section.`);
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith('## '));
  return lines.slice(start + 1, length < 0 ? undefined : start + 1 + length).join('\n').trim();
}

/** Downloads a published version. A version can take a moment to show up after publishing. */
async function download(tag, folder, { attempts = 5, pause = 5000 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync('npm', ['pack', tag, '--ignore-scripts', '--prefer-online', '--pack-destination', folder], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      if (attempt === attempts) throw new Error(`Could not download ${tag}: ${String(error.stderr).slice(-1000)}`);
      await wait(pause);
    }
  }
}

/** Writes the package, checksum and release text of each tag into a folder. */
export async function prepare(output, tags, options) {
  const folder = resolve(output);
  mkdirSync(folder, { recursive: true });
  const dirs = new Map(readdirSync(join(root, 'packages'), { withFileTypes: true }).filter((entry) => entry.isDirectory())
    .map((entry) => [JSON.parse(readFileSync(join(root, 'packages', entry.name, 'package.json'), 'utf8')).name, entry.name]));
  for (const tag of tags) {
    const { name, version, base } = parseTag(tag);
    if (!dirs.has(name)) throw new Error(`No workspace package is named ${name}.`);
    const notes = changelogSection(readFileSync(join(root, 'packages', dirs.get(name), 'CHANGELOG.md'), 'utf8'), version);
    await download(tag, folder, options);
    const checksum = createHash('sha256').update(readFileSync(join(folder, `${base}.tgz`))).digest('hex');
    writeFileSync(join(folder, `${base}.tgz.sha256`), `${checksum}  ${base}.tgz\n`);
    writeFileSync(join(folder, `${base}.md`), `${notes}\n`);
    console.log(`Prepared ${base}.tgz (${checksum})`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [output, ...tags] = process.argv.slice(2);
  if (!output || !tags.length) throw new Error('Usage: node scripts/release-files.mjs <output folder> <tag> [more tags]');
  await prepare(output, tags);
}
