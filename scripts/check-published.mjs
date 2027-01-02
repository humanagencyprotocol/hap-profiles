#!/usr/bin/env node
/**
 * A published profile version never changes. Published = every *.profile.json on the base branch, listed in index.json or not
 * (an unlisted one was listed once, and mandates given under it still name it), and every entry of its index.json.
 *
 *   node scripts/check-published.mjs <base> [<head>]     e.g. origin/main HEAD, or the commit before a push
 *
 * Refused: another content of a published file (one word is enough), another file mode (a symlink), a removed file, a published entry
 * removed from index.json or pointed at another file. Fine: new versions, new index entries, anything else in the repository.
 *
 * Compared is what git stores, the blob id and the mode of both commits, never the files on disk: those depend on .gitattributes,
 * on links and on the computer that checked them out. Whoever fetches the repository gets the stored bytes.
 *
 * Why one word matters: a mandate carries the hash of the whole profile, every field included, also `description` and `whatsNew`.
 * Gateways ship a copy of each version and the Authority Server has its own. When the two differ, no mandate can be given under
 * that version. To change anything, publish a new version.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** The problems of `head` against `base`; empty when every published version is as it was. Throws when either cannot be read. */
export function problems(base, head = 'HEAD', cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
  /** path -> "mode blob" */
  const tree = (rev) => new Map(git('ls-tree', '-r', '-z', '--full-tree', rev).split('\0').filter(Boolean).map((l) => {
    const [meta, path] = l.split('\t');
    const [mode, , id] = meta.split(' ');
    return [path, `${mode} ${id}`];
  }));
  const index = (rev) => JSON.parse(git('show', `${rev}:index.json`)).profiles;
  const before = { files: tree(base), index: index(base) };
  const now = { files: tree(head), index: index(head) ?? {} };
  const out = [];
  if (now.files.get('index.json')?.startsWith('100644 ') !== true) out.push('index.json is not a plain file.');
  const paths = new Set([...before.files.keys()].filter((p) => p.endsWith('.profile.json')));
  for (const [id, path] of Object.entries(before.index)) {
    paths.add(path);
    const name = id.split('/').pop();
    if (!Object.hasOwn(now.index, id)) out.push(`${name} is published and was removed from index.json.`);
    else if (now.index[id] !== path) out.push(`${name} is published and index.json points it at another file (${path} -> ${now.index[id]}).`);
  }
  for (const path of paths) {
    const was = before.files.get(path);
    if (was === undefined) { out.push(`index.json on ${base} lists ${path}, which is not there.`); continue; }
    if (!now.files.has(path)) out.push(`${path} is published and was removed.`);
    else if (now.files.get(path) !== was) out.push(`${path} is published and was changed.`);
  }
  if (paths.size === 0) out.push(`${base} has no profile: nothing was compared.`);
  return { checked: paths.size, out };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const base = process.argv[2];
  if (!base) { console.error('usage: check-published.mjs <base> [<head>]'); process.exit(2); }
  const { checked, out } = problems(base, process.argv[3] ?? 'HEAD');
  for (const p of out) console.error(`::error::${p}`);
  if (out.length > 0) { console.error('A published version never changes. Publish a new version instead.'); process.exit(1); }
  console.log(`${checked} published files are unchanged against ${base}.`);
}
