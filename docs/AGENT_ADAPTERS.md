# Local CLI adapter contract

An adapter connects an executable you already trust and have installed. It does not turn an interactive desktop application into a headless agent. Use the tool vendor's supported authentication and invocation methods. A paid web subscription is not automatically an API subscription.

## Setup

1. Install the agent and complete its sign-in outside Ultharness.
2. Read the installed version's documentation for headless review and edit modes.
3. In Apps & gateways, enter a command name on PATH or an absolute executable path.
4. Enter argument arrays as JSON. Keep review arguments read-only according to the CLI's own permission model; omit edit arguments if unsupported.
5. Choose stdin input, or include exactly one standalone `{prompt}` argument in each array. Placeholders are passed as one argument, never evaluated by a shell.
6. Choose text output, or supply a wrapper translating vendor events to the JSONL contract below.
7. Save, review the executable on task approval, and run only when you are ready to incur provider usage. Saving and diagnostics do not run the CLI.

The app runs the executable with the project as its working directory. Existing project locks, explicit approval, cancellation, timeout and bounded output handling apply. The executable retains its own tools and filesystem access. A prompt saying “review only” is not an OS sandbox.

## JSONL output

Write one JSON object per stdout line. Tool events describe actual actions, not intended actions. Text events contain the final report or text fragments to concatenate. Emit usage as incremental deltas, not cumulative snapshots:

```json
{"type":"text","text":"A concise report fragment.\n"}
{"type":"tool","name":"read_file","detail":"src/main.ts"}
{"type":"usage","usage":{"input_tokens":1200,"cached_input_tokens":400,"output_tokens":200}}
{"type":"error","message":"Authentication failed"}
```

Input includes cached input. Do not count the cached amount again. Unknown usage must be omitted, not reported as zero. An error event or nonzero exit fails the run; missing assistant output also fails. Tool records are adapter-provided evidence, not independent verification. Malformed or unrecognized output does not count as a valid structured assistant report.

Plain text stdout becomes the report and has no token or tool telemetry. Stderr is diagnostic output and nonzero exit signals failure. Plain text adapters cannot satisfy required-tool runs. Custom mission adapters require structured output and configured edit arguments. A wrapper must return the mission's requested report format, including JSON planning/review reports where requested.

## Credentials and portability

Map destination environment names to existing source names. For example, save `{"VENDOR_API_KEY":"MY_VENDOR_KEY"}` in the adapter and set the real `MY_VENDOR_KEY` in private settings.env. Do not place secrets in command arguments or adapter JSON. Metadata export includes local paths and arguments; review before sharing. Import only opens an editable configuration form.

Task approval pins executable settings, not the executable file's contents or the vendor's mutable account state. Configuring another path after approval will not redirect that task. Custom agents configure their MCP servers in their own CLI; they do not automatically receive Ultharness MCP connections.

## Limits

Budget guards rely on reported usage; delayed or missing usage can overshoot or undercount. No model call is made to determine readiness. The app does not assert that an executable is authenticated, free, entitled to a particular model, or compatible merely because it exists on PATH. Review vendor billing and permission settings in that vendor's interface.
