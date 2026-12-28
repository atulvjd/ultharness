# Reliability checks

Use Node 24 with installed lockfile dependencies (npm ci on a connected development machine). Run npm test with local socket permission. Tests use local fixtures. No provider key is required. Run node --test test/reliability.test.mjs for disk, compiler, interrupted write and legacy table coverage. Run node scripts/benchmark-reliability.mjs for generated 50, 1000 and 5000 file projects. The process cleans up its own temporary fixtures. Benchmark values include warmed caches and exclude UI scheduling.

## Outstanding native checks

1. Use a disposable Mac account and fixture project. Open two files, split panes, edit one, create an unsaved third tab, select text and scroll. Wait five seconds.
2. Force quit the test app. Modify the edited source externally. Reopen the project, inspect conflict indicators and compare before restoring all. Check tab order, selection, scroll, pane focus and unchanged disk bytes. Confirm stale save fails.
3. Repeat with a deleted file, unavailable project, offline storage, reload and system restart. Verify discard confirmation and another launch. Check keyboard navigation and VoiceOver.
4. Test imports during rapid typing and split-pane project switches. Measure idle CPU, typing latency and sustained worker memory. Confirm terminal shutdown and cancelled streams leave no active work.
