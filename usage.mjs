const count = value => Number.isFinite(value) && value >= 0 ? value : 0;
export function normalizeUsage(usage, provider = 'codex') {
  if (!usage || typeof usage !== 'object') return null;
  const claude = provider === 'claude';
  const antigravity = provider === 'antigravity';
  if (!['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens'].some(k => Number.isFinite(usage[k]))) return null;
  return {
    input_tokens: count(usage.input_tokens) + (claude ? count(usage.cache_read_input_tokens) + count(usage.cache_creation_input_tokens) : antigravity ? count(usage.cache_read_tokens) : 0),
    cached_input_tokens: count(claude ? usage.cache_read_input_tokens : antigravity ? usage.cache_read_tokens : usage.cached_input_tokens),
    output_tokens: count(usage.output_tokens)
  };
}
export function addUsage(current, next) {
  if (!next) return current || null;
  return Object.fromEntries(['input_tokens', 'cached_input_tokens', 'output_tokens'].map(key => [key, count(current?.[key]) + count(next[key])]));
}
export function usageTotals(tasks) {
  const runs = tasks.flatMap(t => [...(t.runHistory || []), ...(t.runs && !t.runArchived ? [{ usage: t.usage, costUsd: t.costUsd }] : [])]);
  const reported = runs.filter(r => r.usage);
  return { ...reported.reduce((total, run) => addUsage(total, run.usage), { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0 }), runs: runs.length,
    reportedRuns: reported.length, costRuns: runs.filter(r => Number.isFinite(r.costUsd)).length,
    costUsd: runs.reduce((sum, r) => sum + (Number.isFinite(r.costUsd) ? r.costUsd : 0), 0) };
}

// Input includes cached tokens; do not count the cache a second time.
export function tokenBudget(value) {
  if (value === undefined || value === null || value === '') return null;
  const budget = Number(value);
  if (!Number.isSafeInteger(budget) || budget < 1000 || budget > 100000000) {
    throw Object.assign(new Error('Token budget must be a whole number from 1,000 to 100,000,000, or blank for unlimited.'), { status: 400 });
  }
  return budget;
}
export function taskTokens(task) {
  const usage = usageTotals([task]);
  return usage.input_tokens + usage.output_tokens;
}
