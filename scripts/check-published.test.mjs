import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { problems } from './check-published.mjs';

const FILE = 'garden/0.1.profile.json';
const UNLISTED = 'garden/0.0.profile.json';
/** A repository whose main publishes garden@0.1 (and holds an older, unlisted 0.0); `change` edits it and the edit is committed. */
function check(change) {
  const dir = mkdtempSync(join(tmpdir(), 'published-'));
  const write = (path, value) => { mkdirSync(join(dir, path, '..'), { recursive: true }); writeFileSync(join(dir, path), typeof value === 'string' || Buffer.isBuffer(value) ? value : `${JSON.stringify(value, null, 2)}\n`); };
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.symlinks=true', '-c', 'core.autocrlf=false', ...a], { cwd: dir, encoding: 'utf8' });
  const index = { profiles: { 'x/garden@0.1': FILE } };
  write('index.json', index);
  write(FILE, { id: 'x/garden@0.1', description: 'a', whatsNew: 'b' });
  write(UNLISTED, { id: 'x/garden@0.0' });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'published'); git('checkout', '-qb', 'change');
  try {
    const keep = change({ dir, write, git, index, read: (p) => JSON.parse(readFileSync(join(dir, p), 'utf8')) });
    git('add', '-A'); git('commit', '-qm', 'change', '--allow-empty');
    keep?.();
    return problems('main', 'HEAD', dir).out;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('nothing changed, a new version and a README are fine', () => {
  assert.deepEqual(check(() => {}), []);
  assert.deepEqual(check(({ write, index }) => {
    write('index.json', { profiles: { ...index.profiles, 'x/garden@0.2': 'garden/0.2.profile.json' } });
    write('garden/0.2.profile.json', {}); write('README.md', 'x');
  }), []);
});
for (const [what, edit] of [['what is new', { whatsNew: 'c' }], ['a description', { description: 'c' }], ['a new key', { extra: 1 }]]) {
  test(`${what} in a published version is refused`, () => {
    assert.deepEqual(check(({ write, read }) => write(FILE, { ...read(FILE), ...edit })), [`${FILE} is published and was changed.`]);
  });
}
test('a file that is not listed in index.json is protected too', () => {
  assert.deepEqual(check(({ write }) => write(UNLISTED, {})), [`${UNLISTED} is published and was changed.`]);
  assert.deepEqual(check(({ dir }) => rmSync(join(dir, UNLISTED))), [`${UNLISTED} is published and was removed.`]);
});
test('a removed file, a removed entry and an entry pointed elsewhere are refused', () => {
  assert.match(check(({ dir }) => rmSync(join(dir, FILE))).join(), /was removed/);
  assert.match(check(({ write }) => write('index.json', { profiles: {} })).join(), /removed from index\.json/);
  assert.match(check(({ write }) => { write('index.json', { profiles: { 'x/garden@0.1': 'garden/new.json' } }); write('garden/new.json', {}); }).join(), /another file/);
});
test('bypass: working-tree-encoding shows the old bytes on disk while git stores others', () => {
  let onDisk; let original;
  const out = check(({ dir, write }) => {
    original = readFileSync(join(dir, FILE));
    write('.gitattributes', `${FILE} working-tree-encoding=UTF-16LE\n`); // git stores the re-encoded text, the checkout holds the old bytes
    return () => { onDisk = readFileSync(join(dir, FILE)); };
  });
  assert.deepEqual(onDisk, original, 'the files on disk look untouched');
  assert.deepEqual(out, [`${FILE} is published and was changed.`]);
});
test('bypass: a symlink to a copy with the same bytes', () => {
  const out = check(({ dir, write }) => {
    write('garden/copy.json', readFileSync(join(dir, FILE)));
    rmSync(join(dir, FILE)); symlinkSync('copy.json', join(dir, FILE));
  });
  assert.deepEqual(out, [`${FILE} is published and was changed.`]);
});
test('line endings on disk do not matter: eol=crlf is not a change', () => {
  let crlf = false;
  const out = check(({ dir, write, git }) => {
    write('.gitattributes', '*.json text eol=crlf\n');
    return () => { rmSync(join(dir, FILE)); git('checkout', '--', FILE); crlf = readFileSync(join(dir, FILE), 'utf8').includes('\r\n'); };
  });
  assert.equal(crlf, true, 'the file on disk has CRLF');
  assert.deepEqual(out, []);
});
test('a base or head that cannot be read is an error, never "nothing changed"', () => {
  assert.throws(() => problems('no-such-branch'));
  assert.throws(() => problems('HEAD', 'no-such-branch'));
});
