import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const conflict = message => Object.assign(new Error(message), { status: 409 });
function git(root, args, options = {}) {
  try {
    return execFileSync('git', ['-C', root, '-c', 'core.hooksPath=/dev/null', ...args], {
      encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'], ...options
    }).trimEnd();
  } catch (error) {
    throw conflict(String(error.stderr || error.message).slice(0, 1800));
  }
}
export function workspaceBase(root) {
  const resolved = realpathSync(root);
  if (realpathSync(git(root, ['rev-parse', '--show-toplevel'])) !== resolved) throw conflict('Connect the Git repository root to use isolated workspaces.');
  const head = git(root, ['rev-parse', '--verify', 'HEAD']);
  if (git(root, ['ls-tree', '-r', head]).split('\n').some(line => line.startsWith('160000 '))) throw conflict('Isolated workspaces do not support Git submodules.');
  return { root: resolved, head, common: realpathSync(git(root, ['rev-parse', '--path-format=absolute', '--git-common-dir'])) };
}
function directory(dataDir, taskId) {
  if (!/^task_[a-f0-9-]+$/i.test(taskId)) throw conflict('Invalid isolated task identifier.');
  return path.join(realpathSync(dataDir), 'worktrees', taskId);
}
export function verifyWorkspace(root, dataDir, task) {
  const location = directory(dataDir, task.id);
  if (!task.worktree || task.worktree.path !== location || !existsSync(location) || realpathSync(location) !== location) throw conflict('The task worktree is unavailable. Its files may need to be recovered manually.');
  const origin = workspaceBase(root);
  if (origin.root !== task.worktree.root || origin.common !== task.worktree.common || workspaceBase(location).common !== origin.common) throw conflict('The worktree no longer belongs to the connected repository.');
  return location;
}
export function openWorkspace(root, dataDir, task) {
  if (task.worktree?.path) return verifyWorkspace(root, dataDir, task);
  const base = task.workspaceBase;
  const current = workspaceBase(root);
  if (!base || current.root !== base.root || current.common !== base.common) throw conflict('The approved repository has changed.');
  if (!/^[a-f0-9]{40,64}$/.test(base.head)) throw conflict('Invalid base commit.');
  const location = directory(dataDir, task.id);
  mkdirSync(path.dirname(location), { recursive: true, mode: 0o700 });
  if (existsSync(location)) throw conflict('A worktree directory already exists. Review its files before continuing.');
  git(root, ['worktree', 'add', '--detach', location, base.head]);
  task.worktree = { ...base, path: location, createdAt: new Date().toISOString() };
  return location;
}
function workingTree(root) {
  const temp = mkdtempSync(path.join(os.tmpdir(), 'uh-worktree-index-'));
  const env = { ...process.env, GIT_INDEX_FILE: path.join(temp, 'index') };
  try {
    git(root, ['read-tree', 'HEAD'], { env });
    git(root, ['add', '-A', '--', '.'], { env });
    if (git(root, ['ls-files', '--stage'], { env }).split('\n').some(line => line.startsWith('160000 '))) throw conflict('Nested repositories cannot be included in the change review.');
    return git(root, ['write-tree'], { env });
  } finally { rmSync(temp, { recursive: true, force: true }); }
}
export function isolatedDiff(root, dataDir, task) {
  const location = verifyWorkspace(root, dataDir, task);
  const tree = workingTree(location);
  const target = workingTree(root);
  const args = ['diff', '--no-ext-diff', '--no-textconv'];
  // Preserve the patch's final newline for git apply.
  const patch = execFileSync('git', ['-C', location, ...args, '--binary', task.worktree.head, tree, '--'], {encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024,stdio:['pipe','pipe','pipe']});
  return { tree, target, targetHead: workspaceBase(root).head, base: task.worktree.head,
    patch, summary: git(location, [...args, '--stat', task.worktree.head, tree, '--']) };
}
export function applyIsolated(root, dataDir, task, expected, beforeApply) {
  const diff = isolatedDiff(root, dataDir, task);
  if (diff.tree !== expected.tree || diff.target !== expected.target || diff.targetHead !== expected.targetHead) throw conflict('Files changed since the preview. Reopen the review.');
  if (diff.base !== diff.targetHead) throw conflict('The main repository HEAD has advanced. Review and integrate the worktree manually.');
  if (!diff.patch) throw conflict('There are no changes to apply.');
  git(root, ['apply', '--binary', '--check', '-'], { input: diff.patch });
  beforeApply();
  git(root, ['apply', '--binary', '-'], { input: diff.patch });
  return diff.tree;
}
