import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUsage, addUsage, usageTotals } from '../usage.mjs';

test('usage normalizes provider caches, aggregates turns and retains prior attempts without double counting', () => {
  const codex = normalizeUsage({ input_tokens: 100, cached_input_tokens: 30, output_tokens: 10 });
  const claude = normalizeUsage({ input_tokens: 40, cache_read_input_tokens: 20, cache_creation_input_tokens: 5, output_tokens: 15 }, 'claude');
  assert.equal(claude.input_tokens, 65); assert.equal(claude.cached_input_tokens, 20);
  assert.equal(addUsage(codex, claude).input_tokens, 165);
  assert.equal(normalizeUsage({}), null);
  const totals = usageTotals([{ runs: 2, runHistory: [{ usage: codex, costUsd: 0.02 }], usage: claude }, { runs: 1 }, { runs: 1, runArchived: true, runHistory: [{ usage: codex, costUsd: 0 }] }]);
  assert.equal(totals.input_tokens, 265); assert.equal(totals.cached_input_tokens, 80);
  assert.equal(totals.runs, 4); assert.equal(totals.reportedRuns, 3); assert.equal(totals.costRuns, 2); assert.equal(totals.costUsd, 0.02);
});
