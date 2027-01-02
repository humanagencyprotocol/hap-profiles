import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { problems } from './check-published.mjs';

/** A repository whose main publishes garden@0.1; `change` then edits the working tree. */
function check(change) {
  const dir = mkdtempSync(join(tmpdir(), 'published-'));
  const write = (path, value) => { mkdirSync(join(dir, path, '..'), { recursive: true }); writeFileSync(join(dir, path), typeof value === 'string' ? value : JSON.stringify(value, null, 2)); };
  const index = { profiles: { 'x/garden@0.1': 'garden/0.1.profile.json' } };
  write('index.json', index);
  write('garden/0.1.profile.json', { id: 'x/garden@0.1', description: 'a', whatsNew: 'b' });
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'published');
  try { change({ dir, write, index, read: (p) => JSON.parse(readFileSync(join(dir, p), 'utf8')) }); return problems('main', dir).out; } finally { rmSync(dir, { recursive: true, force: true }); }
}
const FILE = 'garden/0.1.profile.json';

test('nothing changed, a new version and a README are fine', () => {
  assert.deepEqual(check(() => {}), []);
  assert.deepEqual(check(({ write, index }) => {
    write('index.json', { profiles: { ...index.profiles, 'x/garden@0.2': 'garden/0.2.profile.json' } });
    write('garden/0.2.profile.json', {}); write('README.md', 'x');
  }), []);
});
for (const [what, edit] of [['what is new', { whatsNew: 'c' }], ['a description', { description: 'c' }], ['a new key', { extra: 1 }]]) {
  test(`${what} in a published version is refused`, () => {
    assert.match(check(({ write, read }) => write(FILE, { ...read(FILE), ...edit })).join(), /garden@0\.1 is published and its file .* was changed/);
  });
}
test('a removed file, a removed entry and an entry pointed elsewhere are refused', () => {
  assert.match(check(({ dir }) => rmSync(join(dir, FILE))).join(), /was removed/);
  assert.match(check(({ write }) => write('index.json', { profiles: {} })).join(), /removed from index\.json/);
  assert.match(check(({ write }) => { write('index.json', { profiles: { 'x/garden@0.1': 'garden/new.json' } }); write('garden/new.json', {}); }).join(), /another file/);
});
test('a base that cannot be read is an error, never "nothing changed"', () => {
  assert.throws(() => problems('no-such-branch', process.cwd()));
});
