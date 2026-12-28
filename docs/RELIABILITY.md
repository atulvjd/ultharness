# Reliability checklist
Baseline MAIN 1ce9a16 (v0.20.0). Clean tree, 13 test files, no tracked CI or AGENTS instructions. Swift launches desktop/server-entry.mjs and loads the WKWebView shell. Authenticated editor and gateway routes share the loopback engine. SQLite persists workspace and gateway scopes. PTY and adapter processes have separate execution rights. Websites are independent.
- [x] Restore baseline stability. npm test passed 84/85, persistent mission restart failed because delivery initialization blocks all live states.
- [x] Recheck imported types after external and buffer edits without switching consumers.
- [x] Persist drafts independently of project files and require explicit restoration and conflict handling.
- [x] Show analysis limits, prompt estimates and attempt outcomes.
- [x] Run the complete suite, measure local fixtures and verify the packaged DMG.
- [ ] Verify crash, upgrade, notarization and clean installation before production.

## Editor lifecycle

The native window hosts CodeMirror. Each project session records tab order, left and right files, active path, main selection, vertical scroll, timestamp and the version used by the save check. Dirty text stays in a dedicated SQLite table. Changes queue a snapshot after 450 ms. A five-second flush checks pending changes during continuous typing. Page exit is best effort. Wait for persistence before relying on recovery. Up to 128 tabs and 7 MiB of serialized request data are supported. Recovery failed means save manually and check session size, free space and competing windows.

Open Projects and reopen the same project. Choose Recovery to revisit dismissed prompts. Compare with disk reads the file again. Restore one or all opens buffers. Save is separate. For conflicts, copy edits into a new file or reload the disk file and merge manually. A missing source may be recreated by explicit exclusive create. Reconnect a missing folder at the same path before retrying. Discard removes entries from the next snapshot after confirmation. One snapshot per project is retained until replaced or cleared. No automatic expiry or secure erasure. Save important changes outside recovery.

## Diagnostics

The shared worker checks visible panes after 350 ms of inactivity and every 2.5 seconds while visible. It compares dependency identity, size and change time including previously absent paths. Unsaved typed buffers override disk. Changed overlays, active file, project or tracked dependency invalidate the service. Older editor revisions are ignored. The nearest tsconfig or jsconfig supplies compiler options. Inspect the status beside the language before relying on an empty diagnostics list. Unsupported configuration includes extends and references. Large graphs can be partial (250 files, 1,200 probes, roughly four million characters). Individual disk reads are limited to 1 MiB. Symlinks, hidden paths, plugins and full project builds are excluded. Split panes may rebuild the service repeatedly. Use the project's compiler for definitive checks.

## Approval and metering

Review the initial prompt and remove unnecessary selected files in the task form before submission. Check memory, parent report and permissions. The input estimate divides characters by four. CLI instructions, later reads, tools and output can add usage. Task and daily figures use known reports. Pricing and subscription entitlements cannot be inferred.

Gateway traffic separates the logical request and target attempts. Reported means a total or both components were supplied. Partial means some components arrived. Unknown means no usable report arrived. Estimate applies to preview only. Repeated cumulative stream counters replace previous values. Cached and reasoning details should not be added again. Token-capped clients admit one outstanding request per key. The gateway caps pending requests at 16. Limits can overshoot or undercount. Inspect individual attempts when a route falls back. Transport completion does not validate application-level completion.
