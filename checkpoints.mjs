import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const error = message => Object.assign(new Error(message), { status: 409 });
function git(root, args, options = {}) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], ...options });
}
function repository(root) {
  const top = git(root, ['rev-parse', '--show-toplevel']).trim();
  if (realpathSync(top) !== realpathSync(root)) throw error('Connect the Git repository root to use checkpoints.');
  if (git(root, ['ls-files', '--stage']).split('\n').some(line => line.startsWith('160000 '))) throw error('Checkpoints do not support Git submodules.');
  return git(root, ['rev-parse', '--verify', 'HEAD']).trim();
}
function tree(root) {
  const temp = mkdtempSync(path.join(os.tmpdir(), 'uh-index-'));
  const env = { ...process.env, GIT_INDEX_FILE: path.join(temp, 'index') };
  try {
    git(root, ['read-tree', 'HEAD'], { env });
    git(root, ['add', '-A', '--', '.'], { env });
    if (git(root, ['ls-files', '--stage'], { env }).split('\n').some(line => line.startsWith('160000 '))) throw error('Checkpoints do not support nested repositories or Git submodules.');
    return git(root, ['write-tree'], { env }).trim();
  } finally { rmSync(temp, { recursive: true, force: true }); }
}
export function createCheckpoint(root, label) {
  const head = repository(root);
  const saved = tree(root);
  const ref = `refs/ultharness/${randomUUID()}`;
  git(root, ['update-ref', ref, saved]);
  return { id: randomUUID(), root: realpathSync(root), head, tree: saved, ref, label, at: new Date().toISOString() };
}
export function checkpointDiff(root, checkpoint) {
  if (realpathSync(root) !== checkpoint.root || repository(root) !== checkpoint.head) throw error('The project folder or Git HEAD changed. Return to the saved branch before comparing or restoring.');
  const currentTree = tree(root);
  const args = ['diff', '--no-ext-diff', '--no-textconv'];
  const patch = git(root, [...args, '--binary', checkpoint.tree, currentTree, '--']);
  return { currentTree, patch, summary: git(root, [...args, '--stat', checkpoint.tree, currentTree, '--']) };
}
export function restoreCheckpoint(root, checkpoint, expectedTree) {
  const diff = checkpointDiff(root, checkpoint);
  if (!expectedTree || diff.currentTree !== expectedTree) throw error('Files changed since the preview. Review the updated diff before restoring.');
  if (!diff.patch) throw error('There are no changes to restore.');
  git(root, ['apply', '--reverse', '--binary', '--check', '-'], { input: diff.patch });
  const backup = createCheckpoint(root, 'Before rollback');
  git(root, ['apply', '--reverse', '--binary', '-'], { input: diff.patch });
  return backup;
}
