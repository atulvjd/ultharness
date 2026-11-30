import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { taskContext, listContext, contextInstructions } from '../context.mjs';
function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'uh-context-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, 'src')); mkdirSync(path.join(root, 'node_modules'));
  writeFileSync(path.join(root, 'src', 'app.js'), 'export const app = true;');
  writeFileSync(path.join(root, 'README.md'), 'Read me'); writeFileSync(path.join(root, '.env'), 'private');
  writeFileSync(path.join(root, 'credential.key'), 'private');
  symlinkSync(os.tmpdir(), path.join(root, 'outside'));
  return root;
}
test('context browser lists source folders and files without exposing hidden, generated, private or linked paths', t => {
  const root = fixture(t);
  const listing = listContext(root);
  assert.deepEqual(listing.entries.map(e => e.name), ['src', 'README.md']);
  assert.deepEqual(listContext(root, 'src').entries.map(e => e.path), ['src/app.js']);
  assert.equal(listing.truncated, false);
});
test('context validation rejects traversal, absolute, hidden, generated, private, missing and symlink paths', t => {
  const root = fixture(t);
  for (const file of ['../README.md', '/etc/passwd', 'src/../README.md', '.env', 'node_modules', 'credential.key', 'outside', 'outside/file', 'absent', 'src\\app.js', 'src/']) {
    assert.throws(() => taskContext(root, 'selected', [file]), undefined, file);
    assert.throws(() => listContext(root, file), undefined, file);
  }
  assert.throws(() => listContext(root, 'README.md'), /folder/);
});
test('focused paths are bounded, deduplicated and clearly represented in the prompt', t => {
  const root = fixture(t);
  const selected = taskContext(root, 'selected', ['src', 'README.md', 'src']);
  assert.deepEqual(selected.contextPaths, ['src', 'README.md']);
  assert.match(contextInstructions(selected), /Do not scan the whole workspace/);
  assert.match(contextInstructions(selected), /\["src","README.md"\]/);
  assert.deepEqual(taskContext(root), { contextMode: 'auto', contextPaths: [] });
  assert.equal(contextInstructions({}), '');
  for (const value of [[], 'src', Array(21).fill('src')]) assert.throws(() => taskContext(root, 'selected', value), /1–20/);
});
test('large listings report truncation and stay bounded', t => {
  const root = fixture(t);
  for (let n = 0; n < 310; n++) writeFileSync(path.join(root, `file-${n}.js`), '');
  const listing = listContext(root);
  assert.equal(listing.entries.length, 300); assert.equal(listing.truncated, true);
});
