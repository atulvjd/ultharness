# Reliability checklist
Baseline MAIN 1ce9a16 (v0.20.0). Clean tree, 13 test files, no tracked CI or AGENTS instructions. Swift launches desktop/server-entry.mjs and loads the WKWebView shell. Authenticated editor and gateway routes share the loopback engine. SQLite persists workspace and gateway scopes. PTY and adapter processes have separate execution rights. Websites are independent.
- [ ] Restore baseline stability. npm test passed 84/85, persistent mission restart failed because delivery initialization blocks all live states.
- [ ] Recheck imported types after external and buffer edits without switching consumers.
- [ ] Persist drafts independently of project files and require explicit restoration and conflict handling.
- [ ] Show analysis limits, prompt estimates and attempt outcomes.
- [ ] Run the complete suite, measure local fixtures and verify the packaged DMG.
- [ ] Verify crash, upgrade, notarization and clean installation before production.
