# Ultharness

A local workspace for client delivery, coding agents, and recurring operations. Turn a detailed brief into implementation, recorded checks, independent review, and bounded repair cycles.

## Project editor · 0.21.1 candidate

Ultharness opens in **Overview**. In the Mac app, choose **Projects → Open editor** (⌘5 opens Projects). The editor runs locally and needs no AI subscription.

- **Navigate** with ⌘P for files, ⇧⌘F for project search, ⌃G for a line, and ⇧⌘P for commands. Search reads saved source files and caps results at 300 lines. Use the explorer to create files and folders or filter the visible tree. The start screen lists the last three saved files opened during this session. Toggle focus mode with ⇧⌘E to hide the navigation and side panels.
- **Edit** in tabs or split two open files with ⌘\\. Use ⌘F to find and replace, ⌘S to save, and ⌥⌘S to save all. Compare unsaved edits with the saved version from the breadcrumb bar.
- **Code intelligence** includes syntax highlighting, folding, outline and parser diagnostics where supported. For JS and TS, hover for types and use ⌘-click or F12 for definitions. The TypeScript worker checks visible panes against open JS/TS edits and bounded disk dependencies. It reads nearby tsconfig/jsconfig compiler options and supports path aliases. Config inheritance, project references and plugins have limited or no support. Type analysis is limited to 300,000 characters per active file.
- **Recovery** offers previous tabs and local drafts. Compare with disk before restoring. Save explicitly. Sensitive content and recent edits may be absent. See [Reliability](docs/RELIABILITY.md).
- **Run and debug** saved files using the toolbar. The terminal opens zsh in the project directory (Control + backtick). Hiding a terminal keeps it running. End it with the trash button. Up to four processes can run at once. The app bundles Node and npm. Other runtimes must be installed locally. JavaScript and supported TypeScript use Node Inspector, and Python uses pdb. The terminal accepts debugger commands. Only run trusted projects as commands run with your Mac account permissions.
- **Source control** shows history, working tree and staged diffs, with individual stage and unstage buttons. Connect the Git repository root and install the macOS command line tools.
- **Agent** (⌘L) prepares a Quick Ask about a saved file or highlighted range. The file remains in scope. Review the request, context, model and token budget before approval. In Suggest edit mode, a single fenced replacement can be reviewed as a diff while the original tab and session are open. Apply changes to the buffer, then save separately.

Tabs and edits stay in memory when switching views. Save before quitting or reloading. The editor accepts UTF-8 source files up to 1 MiB and uses the same exclusions as focused context. Hard links, mixed line endings and files without write permission are read-only. A save checks the disk version before replacing the file. If a conflict occurs, copy your edits before reloading from disk.

## Optional model routing

The existing agent and delivery flows continue to work with the local gateway switched off.

1. Open **Apps & gateways → Provider tools** and add a local or hosted endpoint. **Check catalog** reads model names without starting inference. A successful catalog request cannot confirm model availability or quota.
2. In **Model routing → Advanced routing → Model combos**, give a model or group an alias. Pick priority, round robin, weighted selection or fastest response headers. **Preview order** simulates one selection without sending a prompt. If an endpoint changes, review and resave its target.
3. In **Advanced routing → Client keys**, create a key scoped to one combo or all current and future combos. Copy it once. The app stores a hash and the final four characters. Set daily request and reported token limits per key. An authorized client can call the models without task approval. Missing, late or concurrent usage reports can exceed a token limit. These limits are separate from the workspace agent budget.
4. Open **Advanced routing → Local gateway** to start the listener. It defaults to `http://127.0.0.1:20129/v1` and stops on quit. Use your key as a bearer token or x-api-key. GET `/models` lists enabled aliases. POST `/responses`, `/chat/completions` and `/messages` forward JSON or streamed responses. Every target needs to support the client's protocol. The gateway replaces the model with the selected ID and supplies the endpoint credential.
5. Check **Token usage → Gateway usage** to see the last 500 gateway calls, including attempted targets, time to headers, duration and reported usage. Request bodies and responses stay out of gateway logs. Clearing history resets fastest-route measurements and leaves daily quota counters intact.

Connection failures, HTTP 408, 429 and server errors can send the same request to another listed provider. Each attempt could incur costs. Once a successful response starts, the gateway does not retry it. Check every destination before enabling a combo. Gateway keys, combinations and logs stay on this Mac and are separate from workspace backup exports.

Standalone Codex tasks can select an enabled combo while the listener is running. Approval pins the combo revision and the endpoints. Each run gets temporary access to that combo. Direct CLI and upstream-only tasks remain visible in **Token usage**.

With `ULTHARNESS_OMNIROUTE_ONLY=1`, the app shows one read-only combo and requires the restricted OmniRoute key. Client keys are scoped to that exact endpoint and model. Extra request fields are rejected. The advertised catalog is for browsing only. Existing agent runs continue to connect to OmniRoute directly. To manage additional providers and combos, set the flag to 0 in the desktop settings file and restart the app. Restricted keys do not carry over to unrestricted mode.

## Separate desktop apps

Ultharness is the coding and delivery workspace. Newt is maintained in its own `newtv1` repository with a separate app, bundle identifier, settings, and installer. Build Ultharness here with `npm run package:mac`; build Newt from its own repository with `bash scripts/build-app.sh`. Ultharness does not bundle or launch Newt.

## One aim → persistent live delivery · 0.5.0

Click **Start with an aim**, describe the result, add reference URLs or project-relative documents, choose the project folder, and press **Start & watch live**. Optional run settings let you select the model route, reusable connections, persistent mode (up to 100 repairs plus three recoveries), or a short run (three repairs). The default persistent time budget is 12 hours. That start action authorizes the displayed cycle; there is no second approval for each step.

Planning begins without assumed file paths or scripts. The planner inspects the actual workspace and derives an implementation plan, measurable criteria and finite checks from the original aim. The original aim and references remain in every build/review prompt. Fixed standards require honest reference handling, actual browser evidence for website interactions and responsive behavior, and no weakened tests or invented integrations. Planner output is validated before building; arbitrary script names, invalid paths and malformed plans block the run. Verification scripts use build/test/check/lint/typecheck/verify names and may need to be added by the builder. These scripts execute project code as your Mac user; they are not an OS sandbox.

Then the harness builds, runs recorded checks, reviews in a fresh session, and repairs rejected work within the selected limit. It defaults to an available Codex CLI, or Claude if Codex is unavailable, and uses that same CLI in a separate review session unless another reviewer is explicitly selected through the API. Availability does not establish account authentication or model/tool capability. Persistent mode retries temporary provider failures within its recovery budget; missing access or tools stop for attention. Missing browser evidence must be rejected, not reported as visually verified. Checks/review passing makes the work ready for your acceptance; it does not automatically publish it or guarantee correctness. Model usage may be billed, with no monetary budget enforcement.

**Live workspace** streams actual logs, tool output, check results, the derived standards and review evidence. **Stop cycle** cancels the active step. **Live site preview** displays static `index.html` output, checking `dist`, `build`, `out`, then the project root. It reloads when relevant files change. It does not launch framework development servers or proxy application backends. The preview runs on a separate loopback origin in a sandboxed iframe, blocks forms/external connections, omits hidden paths and private file types, and rejects symlinks outside the project. Static output may therefore preview while API-dependent features require the project's own runtime.

With the browser backend already running (`npm start`), the same flow takes one command:

```sh
npm run aim -- "Build my client's complete architecture website; match the references and verify responsive behavior" --project "/path/to/client-project" --ref "docs/brief.md" --ref "https://example.com/design" --repairs 3
```

The command connects an existing project folder if necessary, starts the mission, and streams its logs until it passes review or needs attention. Ctrl+C stops that cycle. Use `--server http://127.0.0.1:PORT` for another local backend (including the desktop app's URL), and `--route omniroute --model EXACT_ID` for a routed model. The default model route is your installed CLI account; no global CLI settings are rewritten. A mission allows at most one planner plus `2 × (repair limit + 1)` AI runs, with three additional recoveries in persistent mode.

The `POST /api/missions` endpoint accepts `aim`, `projectId`, optional `references` and `connectionIds`, and optional `builderId`, `reviewerId`, `maxRepairs`, `runPolicy` (`persistent` or `bounded`), `maxMinutes`, `route`, `model`. API clients must explicitly choose persistent mode; the UI and CLI select it by default. It starts the cycle immediately. Existing advanced client-brief forms and ordinary tasks keep their earlier behavior. Active planning reserves the project. After restart, bounded cycles require approval; persistent cycles can recover their interrupted phase within the original approval, remaining time and recovery budgets.

## Interface update · 0.3.1

The dashboard uses a charcoal palette with lime accents, a delivery-focused overview, readable status cards, grouped navigation and responsive layouts. Client deliveries have stage indicators and filters for all work, in-progress work, review, and accepted deliveries. The client-brief form is split into project, acceptance, team, and check sections.

Click **Search workspace** or press **⌘K / Ctrl+K** to find a page, task number, client, or delivery. Use the arrow keys and Enter to open a result; Escape closes search and dialogs. On narrower screens, the navigation button opens a labelled menu with keyboard focus contained inside it. Existing tasks, approvals and delivery evidence remain available through their usual controls.

## Mac app and disk image

Open the generated `.dmg`, drag **Ultharness** into **Applications**, and launch it. The native Mac window, Node runtime, npm and npx are bundled. Codex, Claude, OmniRoute, Ollama, their accounts and model weights remain separate installations.

The Mac application starts its own bundled engine and keeps state under `~/Library/Application Support/Ultharness/workspace`. It does not require a browser, Terminal command or separately running server. Choose **File → Connect Project Folder** to add a project with the native folder picker. Native menu shortcuts open Quick Ask (⌘N), Overview (⌘1), Tasks (⌘2), Apps & Gateways (⌘3) and Token Usage (⌘4). The app does not move databases from source checkouts.

**Model Services** can start installed OmniRoute or Ollama. Processes started by the Mac app stop when it quits. Previously running services remain running. Save standalone app gateway credentials in a private `~/Library/Application Support/Ultharness/settings.env` file to retain them across launches, or use the existing session key form. **File → Open Desktop Log** shows startup issues.

Build locally on macOS with Xcode Command Line Tools and an official Node.js 24+ distribution:

```sh
npm run package:mac
```

This creates `dist/Ultharness.app`, a versioned `.dmg`, its SHA-256 file, and build metadata. The build uses the host Node architecture. The current Apple Silicon package requires macOS 14+. Only an explicit source-file allowlist is bundled. Keys, `.env`, SQLite databases, logs and model weights are excluded. The official Node runtime's license and npm's included licenses are bundled. Dependencies needed by client projects remain project-specific.

The local build is ad-hoc signed and verified, but not Apple-notarized. Public distribution with Developer ID and notarization is a separate release step described in [Apple's distribution guidance](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). The installer does not change macOS security settings.

## Run

Requires **Node.js 24 or newer**. No npm dependencies or build step.

```sh
npm start
```

Open **http://127.0.0.1:4310**. Stop with Ctrl+C. `npm run dev` restarts the backend when its source changes; refresh the browser after frontend changes.

To use the installed OmniRoute gateway, run `npm run gateway` in a second terminal. If you use local Ollama models, start `ollama serve` in another terminal or start the Ollama app.

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4310` | Local HTTP port |
| `ULTHARNESS_ROOT` | This repository | Initial project directory on first start |
| `ULTHARNESS_DATA` | `.ultharness` in this repository | SQLite data directory |
| `OMNIROUTE_BASE_URL` | `http://127.0.0.1:20128/v1` | Initial OmniRoute URL on first start |
| `OMNIROUTE_API_KEY` | Unset | Optional gateway key, read by the local backend |

`npm start` and `npm run dev` load an optional local `.env` file. Use `.env.example` as a starting point. The actual `.env` is ignored by Git.

## OmniRoute

For an OmniRoute-only setup, set `ULTHARNESS_OMNIROUTE_ONLY=1`, `ULTHARNESS_OMNIROUTE_MODEL=ultharness-free`, the gateway URL, and a restricted `OMNIROUTE_API_KEY` in the ignored `.env`. Set the same values in the desktop app's private `settings.env` when using its bundled server. New UI and CLI missions use that combo; the server rejects direct-account and other-model runs, including old approved tasks. Missing keys or an unavailable gateway stop execution. Existing tasks and briefs retain their original route and must be recreated to use the locked combo.

The gateway key must restrict models, combos, and provider connections to the intended free or local routes. The local `ultharness-free` setup uses catalog entries advertising zero input/output prices and local Ollama as a final fallback, with key-level compression enabled. Codex still supplies the agent loop and file tools, with `requires_openai_auth=false`; inference goes through OmniRoute instead of the Codex account. This combo disables reasoning effort and summaries for compatibility with small models and to reduce token use. Catalog pricing and tool support do not prove a successful coding run. Free cloud providers have changing quotas and data-handling terms; local inference has hardware limits. Installing a router does not grant a token balance or 1.6 billion free tokens.

OmniRoute can route model requests from either installed coding CLI. The CLI still runs the agent loop and tools; OmniRoute handles upstream providers, model aliases, and fallback policies.

1. Start your OmniRoute instance with `npm run gateway`. This uses the installed `omniroute` CLI on loopback at port 20128. The launcher runs from your home directory and removes Ultharness's client routing variables from the child environment. OmniRoute also reads `.env` from its working directory, so launching it directly from this project can incorrectly treat the app's scoped client key as a server key.
2. Open **Model routing** in Ultharness. Set the gateway URL and click **Save & test connection**. This only requests `/v1/models`; it does not perform inference.
3. Select a default model from the returned catalog, or enter an exact model/combination ID. Catalog visibility does not verify upstream provider authentication or quota.
4. Create a task or routine for Codex or Claude. Choose **OmniRoute** under **Model route**, then choose a model or leave the field to use your default. Built-in local checks do not use the gateway.
5. Review the gateway URL and model on the task's approval screen, then approve the run. The URL and model are pinned for that approved attempt. A retry captures the current gateway URL and requires approval again.

The **Model routing** dashboard groups catalog entries by provider. Click a provider to filter its models, or search by model ID. **Create demo task** and **Try model** prepare a short, review-mode task using an installed coding agent. You can inspect the instructions before submitting and approving it. These buttons do not make inference calls by themselves. Provider labels describe configured routes; discovery does not independently verify pricing, quota, generation, or tool support. The gateway's own key policies control which models the app may use.

The installed `ollama-local/llama3.2:3b` route disables Codex reasoning effort and summaries for that run because Llama 3.2 rejects thinking requests. Other routes keep their existing model settings. A successful text reply does not establish that a small local model can follow coding instructions or use tools reliably. The override uses the documented [Codex reasoning settings](https://learn.chatgpt.com/docs/config-file/config-reference).

For a gateway requiring authentication, set `OMNIROUTE_API_KEY` in the local environment or `.env`, or enter its gateway key in the connection form. Form-entered keys live only in server memory until restart. Keys are not written to SQLite, returned in snapshots, or placed in CLI command arguments. A key is associated with its gateway URL and is not automatically forwarded when you change endpoints. A local gateway that does not require authentication uses a non-secret `local` placeholder for CLI compatibility.

The default model is saved only as a convenience for new tasks. Selecting it does not change existing tasks or your global CLI settings. Each run uses Codex `-c` provider overrides or Claude process-local gateway environment variables; it does not rewrite `~/.codex/config.toml` or `~/.claude/settings.json`. Codex uses OmniRoute's Responses endpoint, and Claude uses its Anthropic Messages endpoint. Claude routing to non-Claude models relies on OmniRoute's compatibility layer and is not supported by Anthropic itself.

References: [OmniRoute Codex configuration](https://omniroute.hagicode.com/en-US/guides/codex-cli-configuration/), [OmniRoute Claude configuration](https://omniroute.hagicode.com/en-US/guides/claude-code-configuration/), [Codex custom model providers](https://learn.chatgpt.com/docs/config-file/config-advanced), and [Claude gateway support](https://code.claude.com/docs/en/llm-gateway).

## Client website delivery

1. Connect a dedicated client folder under **Projects**. The folder must already exist; use an empty folder for a new website.
2. Add **Connections** for the client’s repository, Figma design, local documents, CMS, database, API, and hosting references. A reference link supplies context; it does not authenticate or fetch service data automatically.
3. Open **Client deliveries → New client brief**, or use **Try a website brief**. Include the purpose, audience, pages, user flows, content, visual direction, technology, responsive behavior, constraints, and expected handoff.
4. Add one measurable acceptance criterion per line. Choose a builder and reviewer; the reviewer always uses a fresh read-only file session, even when both roles use the same CLI/model.
5. Add required files and/or finite npm verification scripts. File lines can use `path :: required text` for a literal content assertion. Script entries are names such as `build`, `test`, or `test:e2e` from the client project’s `package.json`. Include browser/accessibility checks in those scripts when appropriate. Scripts execute the project’s current code with the app’s user permissions, inherit its environment except gateway client keys, and each has a two-minute timeout. Output includes the executed script, manifest hash and exit status. These are not an OS sandbox.
6. Select connections and a maximum of 0–5 automatic repair attempts. Saving only creates a draft. **Review & start** shows the complete run scope. **Approve & build** authorizes that bounded build/check/review cycle, including automatic repairs, with at most `2 × (repairs + 1)` AI runs on that approval. Normal tasks, routines and sequential workflows keep their existing individual approvals.
7. Follow the current task’s logs. Every build and review requires a structured tool event. Real file checks and npm exit codes gate review. Failed checks go back to the builder. The reviewer must return pass/fail plus evidence for every criterion; missing, malformed, contradictory or incomplete verdicts cannot pass. A rejected review sends its findings back for repair.
8. Passing work becomes **Ready for your review**. Inspect the website and evidence, then **Accept delivery** or **Request changes**. Client feedback invalidates the previous run approval and requires a new one. Download the combined **Evidence report** at any time. Deployment is a separate action.

**Stop cycle** cancels the current step and prevents the next one. Locks remain held until its process exits. A restart blocks interrupted deliveries for review rather than silently resuming them. An active delivery reserves its project against unrelated coding/check jobs until acceptance or requested changes. Project folders cannot change during a cycle. The brief, connection snapshots, project path, route/model and gateway URL are fixed for an approved cycle; later connection edits do not silently change its scope. **Revise brief** creates a new draft while preserving the original history.

A review is an AI assessment, not a correctness guarantee. Tool activity alone does not establish truth; a file-existence check alone does not establish a working website. Unverifiable visual/behavior requirements must be reported as failed. Use meaningful independent tests and inspect the result yourself before acceptance. Provider failures, missing tools, malformed verdicts and exhausted repair limits stop for attention. There is no automatic deployment, external write approval, model-spend budget, or automatic service-account sign-in in this cycle.

## Extending connections

Connections support two adapters:

- **Reference:** a URL and/or project-relative file path plus context. Categories cover GitHub, Figma, files, CMS, databases, deployment, APIs, MCP and other tools. Service authentication is not implied. URLs can include ordinary design/frame parameters, but embedded credentials and recognized authentication token parameters are rejected. Private configuration directories and parent-directory paths are rejected for local references.
- **MCP:** an installed stdio command with a JSON argument array, or a Streamable HTTP endpoint, and an exact allowlist of read tool names. Connections are configured per builder process. Codex receives `mcp_servers` overrides and `enabled_tools`; Claude receives `--mcp-config`, `--strict-mcp-config` and explicit `--allowedTools`. Neither adapter rewrites global CLI settings. Review sessions receive no delivery-added MCP servers. Existing CLI/account policies still apply.

MCP servers, packages and accounts must be installed/configured separately. Saving a connection does not start it or independently verify its tools. Choose only read tools: the server controls their actual behavior, and the allowlist is not proof that a tool has no side effects. Credentials belong in locally configured services/CLI environment or an authenticated local proxy, never connection URLs, command arguments, notes or the client brief. HTTP connections do not provide an OAuth sign-in flow or custom authentication headers. Reference-only CMS/database/deployment cards are not native service clients.

For additional verification integrations, expose a finite npm script in the client project. It can run your existing browser tests, accessibility tests, schema checks, or other tools; its output becomes delivery evidence. Arbitrary deployment/start/dev scripts are not suitable verification steps. The app blocks those common script names, but cannot inspect all effects of arbitrary project code.

Implementation follows [Codex MCP configuration](https://developers.openai.com/codex/mcp) and [Claude CLI configuration](https://code.claude.com/docs/en/cli-reference). MCP argument generation is tested with local fixtures; external service authentication and tool execution require a configured server and a separately approved real delivery run.

## First workflow

1. Click **Inspect workspace**. Scout inventories the real project folder, declared package scripts, and Git status, then saves a report.
2. Click **Check system health**. Pulse records real disk, memory, CPU load, and uptime metrics.
3. Connect another existing folder under **Projects**.
4. Create a task, select **Codex** or **Claude**, choose a project, and describe the work. Choose review or edit access.
5. Submit the task and review it in the approval inbox. **Approve & run** launches the installed CLI. Logs appear in the task; its final response becomes a downloadable artifact.
6. Use **Create follow-up** to hand work to another agent. AI follow-ups receive the latest parent report as context. An optional dependency prevents starting before another task is done.
7. Create a **Routine** for repeated work. Local checks run on schedule. Every AI routine run creates an approval request.

## Multi-step workflows

Open **Workflows** and choose **Inspect & review**, **Inspect, build & review**, or **Operations review**. Customize the goal, project, model route and each step's agent, instructions and access mode. You can add or remove steps, from two to eight total. Local checks retain their fixed inspection or health scope.

The workflow creates ordinary linked tasks. Its first step is submitted when you start it. After a step succeeds, the next step is submitted automatically and receives its predecessor's latest report. Every AI step, including retries, requests its own approval. The selected model is stored per task and its current gateway URL is pinned when that step requests approval.

Pause a workflow to hold future steps and ready tasks. An active task continues until it finishes or you cancel it. A failure or cancellation holds all later steps. Open the failed step and choose **Run again** to retry. If an unavailable or paused agent prevents submission, resolve that issue and pause/resume the workflow. You can also save a workflow without starting it, then resume it later.

This is a sequence you define. The app does not generate plans or delegate work on its own.

Coding review and implementation recipes enable **Require recorded tool activity** for their AI steps. A report without a structured tool event fails that step and holds its successors. This prevents a model's invented command text from counting as file inspection. The requirement is optional per step, task, or routine, so analysis of an existing report can run without tools. For an existing idle task, change its next-run requirement in task details. Details show the last run's recorded tool-action count. Tool activity establishes that a tool was invoked, not that its result or the report is correct.

## Queue and project folders

Eligible ready tasks run in high, normal, then low priority order. Equal-priority tasks use submission time, with task number as a tie breaker. Priority does not interrupt a running job. The task page shows waiting tasks and why they are waiting. Change priority in a task's details. Runner limits, paused agents, dependencies and project locks still determine eligibility.

Under **Projects**, use **Edit project** or **Reconnect folder** after moving a workspace. Existing task history stays linked to the same project. Moving a project's folder requires its active jobs to finish and resets its pending approvals so the new location can be reviewed. Old report contents remain historical records of their original location.

Scout and Pulse are deterministic tools, **not language models**. Their descriptions and reports state their scope. Assign reasoning or coding work to a CLI agent.

## Agents and permissions

| Runner | Integration | Capabilities |
| --- | --- | --- |
| Scout | Built-in Node filesystem inspection, read-only Git status | Project inventory; no AI or file changes |
| Pulse | Built-in Node OS/filesystem metrics | Local health snapshot; no network probing or changes |
| Codex | Installed `codex exec`, JSONL events | `read-only` sandbox for review; `workspace-write` for edits |
| Claude | Installed `claude -p`, stream JSON events | Read/Glob/Grep for review; adds Edit/Write for edits |

The app detects executable availability from the server's `PATH`. It does not install CLIs or log in for you. CLI-default tasks use your CLI's configured account. OmniRoute tasks use the gateway's providers. Sign-in, account limits, and model availability are verified by the provider when a run starts. The dashboard's routing form accepts a gateway key; upstream provider credentials are managed in OmniRoute.

Ordinary CLI tasks, retries and scheduled runs require individual approval in this app. Client deliveries have an explicit approval covering the bounded build/check/review/repair cycle shown in its scope screen. Approval covers whole tasks or the scoped cycle, not each individual tool call. Codex runs with its selected sandbox and `approval_policy="never"`, so requests that need elevated permissions cannot obtain them interactively. Claude receives an explicit file-tool allowlist and, for an approved delivery builder, its selected MCP read tools; shell execution is unavailable through that integration. Provider/project configuration can still affect CLI behavior.

After cancellation, the task shows **Stopping previous run…** until its process exits. Retrying is disabled during that interval so output from the old process cannot overwrite a fresh approval. A CLI that exits without a non-empty assistant report is marked failed, and later workflow steps stay on hold. Startup messages and diagnostic logs do not count as a report. A report still requires your review for correctness.

AI runs send instructions and any context the CLI reads to the configured provider, subject to that provider's settings. Task records and reports are stored locally. The app does not enforce a model-spend budget. A 15-minute run limit, cancellation, and a maximum of two concurrent jobs bound execution. AI coding jobs on the same project are serialized; each agent runs one task at a time.

## Routines and persistence

- Routines use elapsed intervals of 1 minute to 30 days. Enter a custom number of minutes or select an hourly, 6-hourly, daily, or weekly suggestion.
- **Edit routine** changes future task instructions, agent, model route, access mode and interval. Existing tasks and their pending approvals keep their original settings. Changing the interval starts a new countdown. The routine card links to its latest run.
- The scheduler polls every 15 seconds while the server is running. This is not an OS background service.
- An overdue routine runs once after downtime; missed intervals are not replayed.
- An unfinished routine task prevents duplicate runs. Disabled agents do not accept new tasks.
- SQLite stores projects, client briefs and delivery attempts, connection definitions and snapshots, agents, tasks, workflows, approvals, logs, notes, routines, artifacts, and activity.
- Stopping the server terminates its CLI processes. Interrupted jobs are marked failed and can be submitted again. The app does **not** resurrect running processes or resume CLI conversations after a restart.
- Reruns append logs and create another report, preserving earlier artifacts.

## Architecture

```text
Browser dashboard
      │ HTTP actions + Server-Sent Events
Local Node server (127.0.0.1 only)
      ├── SQLite workspace state
      ├── Task queue, dependencies, approvals, project locks
      ├── Interval scheduler
      └── Runners
           ├── Workspace inspection
           ├── System health
           ├── Codex CLI process
           └── Claude Code CLI process
```

`server.mjs` contains the API, queue, scheduler, reports, and adapters. `delivery.mjs` contains the client delivery state machine, verdict gate, connection configuration, and recorded check runner. `public/app.js` renders the dashboard and handles forms and live updates. `public/style.css` contains the responsive visual system.

The server binds only to loopback, validates Host and Origin, requires JSON mutations, serves an explicit asset allowlist, and escapes untrusted content in the UI. It has no multi-user authentication and is intended for a single user's trusted machine. Keep its database private: logs and reports can contain project information.

## Verify

```sh
npm run check
npm test
```

Tests exercise real local reports and downloads, dependencies, routines and edits, persistence, priority ordering, workflow handoffs and separate approvals, pause/resume, failed-step recovery, folder reconnection, origin and input validation, cancellation, stream parsing, CLI permission arguments, gateway discovery/authentication, routing isolation, endpoint pinning, gateway startup isolation, and credential redaction. Delivery tests additionally exercise real npm checks, rejected-review repair loops, final owner acceptance, malformed verdicts, repair exhaustion, recorded-tool requirements, connector validation/snapshots, route pinning, stop controls, restart handling and symlink boundaries. Provider integration tests use local fixture executables and make **no model calls**. Live provider authentication and generation require a user-approved run.

CLI integration references: [Codex non-interactive mode](https://developers.openai.com/codex/noninteractive) and [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference). Installed CLI help was checked during implementation.

## Scope

This version supports persistent and bounded client-delivery automation, human-directed tasks, follow-ups, sequential workflows, recurring local work, references and per-run MCP read-tool connections. It does not provide unlimited autonomous project management, agent-to-agent API access, interactive terminal panes, Git worktree management, SSH execution, native service-account management, automatic cloud deployment, network-device access, or a credential vault.

### Persistent missions (0.5)

Choose **Start with an aim**, add your references, select the client project, and press **Start & watch live**. New UI and CLI missions default to persistent mode: plan → build → recorded checks → independent review → repair, until all criteria pass and the result awaits your acceptance. The original aim, derived criteria, phase checkpoints, logs, checks and review history stay with the mission.

Persistent mode allows up to 100 repairs and three recoveries within a default 12-hour elapsed time budget (maximum 24 hours). Transient 429/502/503/504 and connection failures retry after 15/30/60 seconds. Missing credentials, quota/billing failures, tool denials, invalid evidence and five reviews failing the same criteria require attention. Stop cancels the current process and any scheduled recovery. Passing review never means automatic client acceptance or publication. Model charges are controlled by your provider account; the time/run limits are not a monetary budget.

If the app restarts, persistent missions with a saved approval and unexpired time budget recover their interrupted phase, within the remaining recovery allowance. They retain their approved project, model endpoint and connection snapshots. Bounded missions require an explicit restart. Keys entered in the UI last only for the server session; set the environment variables below for recovery after restart. The computer and app must remain running; this is not an external background hosting service. Existing bounded deliveries retain their selected limits.

```sh
npm run aim -- "Build the complete client website from docs/brief.md" --project /path/to/client --ref docs/brief.md --minutes 720
# Optional: a short run instead
npm run aim -- "Your aim" --bounded --repairs 3 --minutes 120
```

### OpenRouter, OmniRoute and OpenClaw

- **OpenRouter:** Model routing → Provider → OpenRouter. Set your API key, save and test the catalog, choose an exact model ID, then select OpenRouter in mission settings. Uses the installed Codex CLI with the Responses API and a process-scoped provider; global Codex configuration is unchanged. Claude should use OmniRoute instead. Configure `OPENROUTER_API_KEY` in the ignored `.env` file for restarts. A listed model is not proof of tool/Responses compatibility, free quota or a successful coding run. See [OpenRouter's Codex integration](https://openrouter.ai/docs/cookbook/coding-agents/codex-cli).
- **OmniRoute:** Select OmniRoute on Model routing, start the installed gateway with `npm run gateway`, and connect its local `/v1` URL. Choose your existing model or fallback combo. Provider credentials and fallback strategies live in OmniRoute. Select the desired gateway before starting a mission; active missions retain their approved endpoint. See [OmniRoute](https://www.omniroute.online/).
- **OpenClaw:** Run and configure your own local OpenClaw gateway. Connections → Add → OpenClaw. Use `http://127.0.0.1:18789`, optionally enter its gateway token, and select `web_search`, `web_fetch`, `memory_search`, `memory_get`, and/or `browser`. Select that connection when starting the mission. The bundled stdio MCP bridge invokes OpenClaw's documented `/tools/invoke` endpoint, using its own tool policy. Only selected inspection tools are exposed; OpenClaw keeps its underlying service credentials. `OPENCLAW_GATEWAY_TOKEN` (or `OPENCLAW_GATEWAY_PASSWORD`) enables authentication after restart. Only one OpenClaw gateway is supported per mission. See [OpenClaw's tool API](https://docs.openclaw.ai/gateway/tools-invoke-http-api).

The OpenClaw bridge uses its dedicated `openclaw` browser profile for status, tabs, opening/navigating pages, snapshots and screenshots. It does not expose arbitrary shell commands, sending messages, approval overrides or browser interaction actions. Run interaction, accessibility and responsive tests through the client project's finite npm verification scripts (for example Playwright). Gateway policy can deny any tool; failures are reported, never treated as proof of success. Installing Ultharness does not install or authenticate OpenClaw or OpenRouter. Both the builder and the separate review session can use the selected inspection bridge. Browser support and configured tool access must actually work before visual criteria can pass.

To combine all three, connect OpenRouter as a provider inside OmniRoute, select the OmniRoute model/combo for the mission, and attach the OpenClaw connection. Alternatively select OpenRouter directly when you want to bypass the local model router. Ultharness owns the completion loop; the gateways supply model routing and tools.

Desktop users: place restart credentials in `~/Library/Application Support/Ultharness/settings.env` instead of the source checkout’s `.env`. This file is read by the desktop launcher and must stay private.

## Ask, usage, project memory and rollback

The overview composer defaults to **Ask**, which prepares one concise, read-only AI task. Choose **Build** for the full plan/build/check/review/repair mission. Ask tasks still use the installed coding CLI and may read relevant files; the concise-answer instruction is not a hard token limit. The existing run approval applies.

**Token usage** shows reported input, cached input, output and cost across the workspace, projects, missions and tasks. Cached input is included in input totals. Codex turn usage and Claude final usage are normalized; unknown usage/cost is labelled, never estimated as free. Usage updates when the CLI emits its report, not token by token. Previous attempts are retained from this update onward; unavailable older attempt data cannot be reconstructed. This dashboard does not enforce a spending limit.

Edit a project to save up to 4,000 characters of **Project memory**: architecture, conventions, client preferences and known issues. Memory stays in the local database and is sent to the chosen provider on future runs. A task captures memory when submitted; a mission pins it for its approved cycle. Edit this summary deliberately and omit secrets. It supplements project inspection and does not guarantee lower token usage.

**Projects → Save checkpoint** saves tracked and nonignored files in a Git tree without changing HEAD or the real staging index. Edit tasks and missions automatically attempt a checkpoint before their first edits. Projects must point to the root of a Git repository with an existing commit; submodules are unsupported. If automatic saving fails, the task reports that rollback is unavailable and continues. Git ignore rules determine which new files are excluded; checkpoints retain local file contents in Git objects.

Open **Changes & rollback** on a project checkpoint, edit task or live mission to inspect its diff. Restoring reverses all displayed changes, including subsequent manual edits, and first saves a recovery checkpoint. Restore is blocked while runs are active or waiting for approval in that folder, when HEAD changes, or when files change after the preview. Ignored files, HEAD and the real index are left alone. Files staged during a mission can therefore still appear as staged changes after a restore. Restoring invalidates completed delivery acceptance for that folder; verify the restored work again. Checkpoints use local Git storage, not a remote backup or isolated worktree.

## Workspace presentation

The shared UI uses `public/workspace.css` after the base styles to keep navigation, surfaces, typography, forms and responsive layouts consistent across all views. The reference-inspired presentation combines frosted glass, a teal/indigo backdrop, an icon navigation rail, rounded dashboard tiles and a task-completion ring calculated from saved task statuses. The narrow-screen navigation keeps full text labels; reduced-motion and non-blur fallbacks are included. The overview has separate keyboard-accessible Ask/Build choices, a compact team panel and a usage shortcut. Mobile task tables become stacked rows with full titles, agent, status and project details. The Mac packaging allowlist includes the shared stylesheet.

## Focused task context

In **Quick Ask** or an ordinary coding-agent task, change **Project context → Scope** to **Selected files & folders**. Browse the project, filter names in the current folder, and select up to 20 project-relative files or folders. Selected chips remain visible while navigating; changing the project clears the selection. Folder selections include their contents. Switch back to Automatic to let the agent choose context.

Selections are saved with the task and shown on its detail/approval screen. The runner receives path names and focused-reading instructions rather than preloading file contents. Paths are validated when creating, submitting and launching the task; missing paths stop execution. The picker excludes hidden paths, common generated folders, symlinks and known private/binary file types. Listings are bounded to 300 results from at most 2,000 names per folder. This guides model attention and can reduce unnecessary exploration; it is not a filesystem sandbox or a token limit. Project memory, task instructions and any parent report still accompany the request. Managed build missions and routines keep their existing context behavior.

## Apps and saved model gateways

Open **Apps & gateways** to see installed Codex, Claude Code, Antigravity (`agy`) and Freebuff CLIs, open their setup documentation, and create tasks with supported runners. Installation detection only checks the executable on the backend's PATH; it does not establish authentication. Install and sign in within the vendor's application first. Ultharness never imports another app's account files, scrapes OAuth tokens or installs software when saving a connection.

**Antigravity** can run Ask/review tasks, edit tasks, routines, workflows and build missions through its documented streaming CLI interface. Choose Antigravity as the task agent, or as the builder/reviewer under mission run settings. It uses its own signed-in account, `plan` or `accept-edits` mode, `--sandbox`, and no permission-bypass flag. Native tool policies can deny actions; missing results and reported provider/tool-denial errors fail the task. Antigravity uses its own configured tools; Ultharness MCP connections are rejected for this runner. Ordinary reference links/files remain usable. Native permissions and installed-version support determine available tools; Ultharness does not change global Antigravity settings. See [Antigravity headless mode](https://antigravity.google/docs/cli/headless/).

**Freebuff** is listed with executable detection and its [official setup guide](https://github.com/CodebuffAI/freebuff). Automated execution is unavailable: the published Freebuff CLI setup is interactive, and a compatible headless protocol is not established here. It is not silently routed through another product or presented as a working Ultharness agent.

Save any number of supported gateway types (up to 40 connections), including multiple OmniRoute or OpenRouter instances, Ollama, LM Studio and custom servers. Enter a name, API base URL, optional model and key. Select the saved connection under **Model connection** in a task, routine, workflow or delivery. Codex requires a Responses-compatible endpoint and a model with tool support; Claude only supports OmniRoute's Anthropic endpoint. See [LM Studio's compatibility guide](https://lmstudio.ai/docs/developer/openai-compat) and [Ollama's compatibility guide](https://docs.ollama.com/api/openai-compatibility). Chat Completions compatibility alone is insufficient.

**Test catalog** only requests `/models`. It checks catalog reachability, not generation, quota or tool compatibility. Keys entered in the UI are held in server memory and scoped to the normalized endpoint. For restarts, configure an environment variable in the backend's private `.env` or desktop `settings.env`, then save its **name** in the connection's environment-variable field. Secret values are not stored in the workspace database or included in CLI arguments. Connections sharing the same endpoint share its session key. Clearing a session key does not remove an environment-provided key.

**Import JSON** accepts one metadata object or an array of up to 20 objects, with fields `preset`, `name`, `baseUrl`, `model`, `provider` and `credentialEnv`. Secret `apiKey` fields are rejected; add keys separately in each connection form. Imports validate the entire batch before saving. For example:

```json
[
  {"preset":"ollama","name":"Local models","baseUrl":"http://127.0.0.1:11434/v1","model":"your-exact-model-id"},
  {"preset":"custom","name":"Hosted gateway","baseUrl":"https://models.example/v1","model":"your-exact-model-id","credentialEnv":"MY_GATEWAY_API_KEY"}
]
```

Tasks capture the selected endpoint when created and pin it for run approval. Editing or removing a saved connection does not redirect an existing task. New routine runs use the connection's current settings and request their own approval. Delivery cycles retain the approved endpoint through planning, review, repair and recovery. The existing OmniRoute-only environment lock takes precedence and disables additional gateway configuration; this feature does not remove that restriction or provide free provider quota.


## Task token budgets

Quick Ask and new tasks accept an optional total token budget (1,000–100,000,000). Blank means unlimited. The task detail panel shows recorded input plus output across all attempts, remaining allowance, and a budget editor before submission. Cached input is counted once. Approval warnings compare the largest previous attempt with the remaining allowance and flag missing usage data; first-run cost is unknown.

Ultharness includes the remaining allowance in the runner instructions, stops the runner when reported usage reaches the budget, and blocks further submissions until you raise or clear the budget. CLI usage can arrive only after a turn or final result, so this is a reported-usage guard, not an exact billing cap. Missing usage is unknown and can understate consumption. Stopping a task does not undo file changes; review partial output before retrying.

Token Usage ranks agents and the ten highest-usage tasks/mission steps by reported input plus output, including previous attempts. These are token rankings, not estimated currency charges. Budgets apply to individual tasks; they do not set a shared mission or account allowance.


## Mission budgets, recovery and desktop notifications

Build missions and client briefs accept an optional shared token budget. It counts reported input plus output across all phase tasks and previous attempts, including repairs and recovery. The active runner stops when reported usage reaches the allowance and additional AI phases are blocked. Delayed or missing usage can understate consumption or cause overshoot; this is not a provider billing cap. Budget usage appears in the live evidence panel and cycle approval. Change the budget in Review & restart while the mission is stopped; previous recorded task usage remains counted.

After an app restart, interrupted tasks appear under **Recover interrupted work** on Overview. Open a task to inspect saved logs, reports and partial changes, then submit a new attempt for approval. Interrupted missions also require reviewing scope and fresh approval, including persistent missions. Recovery starts a new CLI attempt; it does not restore an in-memory model session or undo partial edits.

In the Mac app, choose **Ultharness → Enable Task Notifications…** and allow notifications in macOS. While the app is running, background task status changes can notify you of completion, failure or required approval. Clicking a notification focuses the app and opens its task. Existing statuses are used as a baseline at launch rather than sending historical notifications. Notifications depend on macOS permission and notification settings.


## Connect your own agent

**Apps & gateways → Add CLI agent** connects an installed noninteractive command-line agent. Configure an absolute executable path or command on PATH, separate JSON arrays of review/edit arguments, stdin or a standalone `{prompt}` argument, and plain text or Ultharness JSONL output. No shell parsing or automatic installation is performed. Interactive-only applications require a supported headless interface or a local wrapper; saving a configuration does not authenticate it or establish provider entitlement.

Each task pins the adapter configuration at creation, shows it for review, and requires the existing run approval. Mission approvals pin custom builder/reviewer configurations for their whole cycle. Later adapter edits apply to new tasks or newly approved cycles. Executable files and vendor account configuration can still change outside Ultharness. A custom executable runs as your user with its own permissions, not the built-in Codex sandbox. Review mode is an instruction plus the flags you configure. Prompt arguments may be visible to other local processes; stdin is preferable when supported.

Adapters inherit a small environment for the current user and local configuration paths. Other values must be mapped explicitly by name, for example `{"VENDOR_API_KEY":"MY_VENDOR_KEY"}`. Put the actual key in private desktop `settings.env` or the source checkout environment. Secret values are not saved in adapter metadata. The CLI can still access its own account files. Do not embed credentials in arguments; exported configurations include arguments and local paths. OmniRoute-only policy continues to disable custom adapters.

Plain text adapters support Ask, tasks and workflows but report unknown token usage and cannot meet required-tool tasks. Custom mission agents require edit arguments and a JSONL wrapper that records tool use. MCP servers for custom agents remain configured in the vendor CLI; built-in source connections continue supporting native runners. Configuration readiness checks never execute the agent or verify authentication.

See [the adapter contract](docs/AGENT_ADAPTERS.md) for the event format, failure behavior and compatibility boundaries. Import opens a review form; export includes configuration only. The Overview also includes focused task starters with editable instructions and token budgets.

## Desktop setup and review

- Open **Apps & gateways → Open setup guide** to choose a signed-in CLI, an API gateway, or an installed adapter. Catalog checks list available model IDs. A trial creates a normal task with its own approval.
- Edit a project to set separate agent, model connection, model, and token budget defaults for **Quick Ask** and **New task**. Adjust them in the task form as needed.
- **Preview initial context** shows the prompt Ultharness assembles. Focused context lists the selected paths, and **Omit project memory** excludes saved memory from that run. The CLI can add its own instructions and read files after approval.
- **Continue with another agent** on a stopped task creates a linked task with an editable brief, prior report excerpt, and checkpoint summary when available. Review the transfer before approval. The new task starts its own run and budget.
- **Review changes** shows a side-by-side checkpoint diff and the latest recorded verification for a delivery when available. Keeping changes records the reviewed file state. Rollback requires confirmation and makes a recovery checkpoint.
- **Manage Keychain key** saves a Mac gateway key for the exact endpoint. Saved keys load on launch. Endpoints shared by multiple profiles use the same key.
- **Ultharness → Check for Updates** checks GitHub for a newer installer for your Mac. The app verifies the asset digest and reveals the downloaded DMG in Finder for installation.

## Isolated workspaces and comparison

For an ordinary coding task, choose Edit mode and enable **Run in an isolated Git worktree**. Ultharness pins the repository's committed HEAD at submission, creates a detached worktree under its private app data directory after approval, and runs the agent there. Uncommitted and ignored files from the main workspace are excluded. Install project dependencies in that worktree if needed. The original repository must have a commit and must be connected at its root. Worktree isolation separates working files, while each CLI still controls its own permissions.

Open the stopped task to review its patch, optionally run a named finite npm verification script, or apply the reviewed changes to the main workspace. Applying checks both file snapshots and requires the original HEAD, a matching patch, and no active main-workspace operations. A recovery checkpoint is saved before applying. Worktrees are retained so you can inspect or manually integrate them. After application, create another task for further edits.

**Projects → Compare agents** prepares two separate edit tasks from the same committed base, with independent agent, model and approval choices. The comparison shows status, duration, reported tokens, patch summaries and recorded local verification, including whether verification matched the reviewed file state. You can apply one candidate to the main workspace.

## Templates, backups, and daily limits

Choose **Save as template** in the workflow creation form, or import a template from JSON. Templates retain step instructions, selected agents, budgets, and model preferences. Review imported settings and choose a project before creating a workflow. The Verifier step can run a named finite npm script in the connected project. AI steps keep their own approvals.

**Projects → Workspace backup** exports a local JSON document with task history, reports, project settings and templates. Restore replaces the current workspace after confirmation, saves a recovery copy in the application data folder, pauses workflows and routines, and clears old approvals. Git repositories, isolated worktree files, checkpoint objects and stored Keychain keys are separate. Reconnect missing project paths and model credentials as needed. Keep backups private because task reports and instructions can contain sensitive data.

**Token usage → Daily token allowance** applies one optional input-plus-output limit to the workspace. Each run is attributed to its local start date. The scheduler pauses new AI runs and reports remaining allowance, ranked projects and endpoints. Active runners stop when their reported usage reaches the daily limit. Delayed or missing reports can understate consumption and cause overshoot. Local verification and inspections remain available.

## Free and local assistants

In the Mac app, open **Team → Free & local models** or **Apps & gateways**. OmniRoute-only workspaces keep their existing pinned combo and disable this library. Discovery reads model metadata. No chat or code is sent for discovery.

- **Ollama** requires a running local server on port 11434 and the ollama executable. Choose Find installed models. Add one assistant or all missing assistants. Paste code into Quick Ask for these text-only agents. They cannot open project files. Known embedding, reranking and cloud names are filtered heuristically. Check any custom aliases yourself.
- **OpenCode Zen** uses the installed opencode CLI and lists opencode/ entries ending in -free. Review tasks use Plan and edit tasks use Build. Free hosted providers may retain prompts. Review project permissions, plugins, provider terms and usage limits before approval. Plain text CLI agents do not supply token accounting or tool evidence.
- **OpenRouter Free** loads the public catalog and keeps free variants and openrouter/free with zero input and output prices. Entries declaring incompatible endpoints or no tool support are excluded. Sign in via the Brave link and save your API key using Add key in the native Keychain dialog. Keys are shared by profiles at the same endpoint. Select a model for a new Codex task. The free router can select different providers between requests. Availability, pricing and daily quotas can change. Refresh before relying on an older catalog.

Discovery is separate from inference. Check the selected model and agent before approving each task. Existing saved agents remain unchanged when you refresh.

Under **Team → OmniRoute**, Browse models refreshes the configured gateway and groups free-labeled, local, community and automatic routes. Search within a group and choose New task to prepare a Codex request. Route labels do not guarantee free access or compatible tool support. Community workers may see submitted content. Find coding agents checks the installed OpenCode provider named omniroute against the refreshed route IDs and merges oc/opencode aliases. Verify the CLI points to your intended gateway before approval.

**Team → Browse local models** shows 71 Ollama tags with approximate manifest sizes. Check the model details and license, start Ollama under Model Services, then select Install and confirm the download. Run one download at a time. Closing the dialog leaves it running while the app is open. Reopen the library to check progress or cancel. Ollama may keep partial layers. Download sizes may change and do not predict memory use. After installation choose Add to team and Ask. Local assistants here use typed or pasted text only, including for vision-capable families. The library never downloads weights on startup.
