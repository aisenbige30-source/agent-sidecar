# Setup and troubleshooting

[English](../README.md) · [中文](../README.zh-CN.md) · [日本語](../README.ja.md)

## Try the dashboard

Run `node demo/server.cjs` from the checkout. The demo has no package dependencies and uses a free loopback port. Open the printed URL. Tabs connected to that demo share fictional in-memory tasks. Ctrl+C ends the server.

## Configure Pi for real work

Use Windows, Node.js 24+, Windows PowerShell 5.1 with DPAPI and Add-Type available, Git for Windows with Git Bash, and a Codex host that supplies a UUID in `CODEX_THREAD_ID`. Keep this checkout on a private local NTFS volume. Avoid shared or cloud-synced folders.

The example installs the tested Pi version into this checkout. Skip the second step if you already have a compatible global Pi CLI.

```powershell
git clone https://github.com/aisenbige30-source/agent-sidecar.git "$HOME/agent-sidecar"
Set-Location "$HOME/agent-sidecar"
npm install --no-save --package-lock=false @earendil-works/pi-coding-agent@1.10.0
```

Use [CC Switch](https://github.com/farion1231/cc-switch) to configure at least one **Pi provider**. The adapter reads `~/.cc-switch/cc-switch.db` in read-only mode. It expects a Pi row with `api` set to `openai-completions`, a nonempty API key, a supported base URL, and a models array with IDs. Keep credentials in CC Switch and out of the repository.

| Alias | Example model ID | Official host | Thinking requested |
| --- | --- | --- | --- |
| `flash` | `deepseek-v4-flash` or `deepseek-flash` | `api.deepseek.com` | high |
| `pro` | `deepseek-v4-pro` | `api.deepseek.com` | high |
| `m4` | `MiniMax-M4` | `api.minimax.io` or `api.minimax.cn` | xhigh |

Use HTTPS. The worker normalizes the endpoint to `/v1`. Availability and limits depend on your provider account. An ambiguous selection fails. Narrow the selection with `CC_FLASH_PROVIDER` (provider ID or name) and `CC_FLASH_MODEL` (exact model ID). Replace FLASH with PRO or M4 as needed.

```powershell
$sidecar = "$HOME/agent-sidecar"
node "$sidecar/doctor.cjs"
node "$sidecar/worker.cjs" flash check
```

The doctor checks prerequisites and local provider matches. The second command asks Pi to list the model. Neither confirms the remote account balance or runs a real inference. If Pi is installed elsewhere, set `SIDECAR_PI_CLI` to the absolute path of its JavaScript entry point, typically `dist/bundle/cli.js`.

## Start from your conversation

In a Codex conversation, run these commands **from the project you want to review**. Use the full printed URL for that conversation. Do not invent a thread ID or copy the link into a different chat.

```powershell
$sidecar = "$HOME/agent-sidecar"
node "$sidecar/board.cjs"
$env:AGENT_TITLE = 'Trace checkout retries'
node "$sidecar/worker.cjs" flash read "Which tests cover checkout retries? Reply with the filenames."
```

Keep the worker terminal open. The worker prints the task ID to stderr and the final redacted reply to stdout. Use `node "$sidecar/board.cjs" --home` inside the host to browse recorded external conversations. The index reads conversation names from the Codex state database or session index when available. If their format changes, project names can appear instead. Standard Codex CLI runs may be omitted from the external index.

To opt into file edits, commands, networking and installed Pi resources, replace `flash read` with `pro native`. Read [the security notes](../SECURITY.md) first. `edit` aliases Pi native mode. A resumed read-only task remains read-only. Start a fresh task to change modes.

For natural-language dispatch, review [the example instructions](../examples/codex-instructions.md) before adding them to your project's instructions. Installation leaves your existing host settings untouched.

## Steer, resume and retrieve

Use the panel or these commands in the original project and conversation. Substitute the worker's ID. Steer applies at the next available model step. Resume requires the same model, a saved Pi session and the original working directory.

```powershell
$id = '<task-id>'
node "$sidecar/worker.cjs" steer $id "Also cover double clicks."
# After the run finishes
node "$sidecar/worker.cjs" resume $id "Summarize the remaining risks."
node "$sidecar/worker.cjs" result $id
```

The worker accepts a prompt argument or standard input. `CC_TIMEOUT_MINUTES` accepts a nonnegative number, with 0 meaning no overall timeout. The project targets a history window of at most 300,000 tokens and reserves 16,384 for compaction. The actual trigger depends on Pi's usage estimate and the configured window. Token and cost figures are estimates.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing conversation ID | Use a host-provided Codex PowerShell session or run the demo independently. |
| Port occupied | Set `$env:SIDECAR_PORT='49321'` to an unused port for both board and workers. The default is 48763. The launcher leaves existing listeners alone. |
| After upgrading | Wait for active work to finish. Choose a new port or restart your old board when idle. The board stays up after tasks finish. |
| Missing commands | Confirm `native` mode, check Git Bash and review your Pi installation. OS or host policy can still prevent an action. |
| Worker waits | Another writer may hold the project's lock. A fourth worker is rejected while three slots are occupied. |
| Cannot resume | Check the original working directory, model ID, Windows user and session age. Cleared tasks and tasks without a saved session cannot resume. |
| Experimental CLIs | Claude Code needs a native executable, configurable with `SIDECAR_CLAUDE_EXE`. Codex CLI requires `codex.exe` on PATH. Use `claude read`, `claude edit`, `codex read` or `codex edit` with a prompt. Each CLI uses its own authentication and tool policies. |
