#!/usr/bin/env node
/**
 * A published profile version never changes. Published = listed in index.json on the base branch.
 *
 *   node scripts/check-published.mjs <base>     e.g. origin/main, or the commit before a push
 *
 * Refused: another content of a published version's file (one word is enough), a published entry removed from index.json or
 * pointed at another file. Fine: new versions, new index entries, anything else in the repository.
 *
 * Why one word matters: a mandate carries the hash of the whole profile, every field included, also `description` and `whatsNew`.
 * Gateways ship a copy of each version and the Authority Server has its own. When the two differ, no mandate can be given under
 * that version. To change anything, publish a new version.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The problems of the working tree in `cwd` against `base`; empty when every published version is as it was. */
export function problems(base, cwd = process.cwd()) {
  const published = (path) => execFileSync('git', ['show', `${base}:${path}`], { cwd, maxBuffer: 64 * 1024 * 1024 });
  const before = JSON.parse(published('index.json').toString('utf8')).profiles;
  const now = JSON.parse(readFileSync(`${cwd}/index.json`, 'utf8')).profiles ?? {};
  const out = [];
  for (const [id, path] of Object.entries(before)) {
    const name = id.split('/').pop();
    if (!Object.hasOwn(now, id)) { out.push(`${name} is published and was removed from index.json.`); continue; }
    if (now[id] !== path) { out.push(`${name} is published and index.json points it at another file (${path} -> ${now[id]}).`); continue; }
    if (!existsSync(`${cwd}/${path}`)) { out.push(`${name} is published and its file ${path} was removed.`); continue; }
    if (!readFileSync(`${cwd}/${path}`).equals(published(path))) out.push(`${name} is published and its file ${path} was changed.`);
  }
  if (Object.keys(before).length === 0) out.push(`index.json on ${base} lists no profile: nothing was compared.`);
  return { checked: Object.keys(before).length, out };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const base = process.argv[2];
  if (!base) { console.error('usage: check-published.mjs <base>'); process.exit(2); }
  const { checked, out } = problems(base);
  for (const p of out) console.error(`::error::${p}`);
  if (out.length > 0) { console.error('A published version never changes. Publish a new version instead.'); process.exit(1); }
  console.log(`${checked} published versions are unchanged against ${base}.`);
}
