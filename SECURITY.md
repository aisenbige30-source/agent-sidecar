# Permissions and data handling

Agent Sidecar is designed for a trusted, single-user Windows workstation. Use a separate, low-privilege environment for untrusted repositories. Never forward the dashboard port or expose it through a public tunnel.

| Boundary | What happens |
| --- | --- |
| Local panel | HTTP listens on 127.0.0.1. Host, origin and request headers are checked. Local programs with access to that port could read or control tasks. Conversation IDs separate views and do not authenticate a user. |
| Pi read | Pi receives read, grep, find and ls. The worker disables Pi extensions, MCP and context files. Reading files can still disclose their contents to a model. The tools do not constitute an OS sandbox. |
| Pi native | Automatic approval is enabled. Installed Pi tools, project instructions, extensions, skills and MCP services can read files, run commands and use the network under your Windows account. They can inherit the worker environment, including its provider token. Review extensions first. |
| Other CLIs | Claude Code uses its own allowed tools. Codex CLI selects its own read-only or workspace-write sandbox. The CLIs can have their own network, storage and billing behavior. |
| Remote processing | Your selected provider can receive prompts, source and tool results. The dashboard stays local. The demo never dispatches an agent. |

## Stored information

- Live runs use `runs/` and a local `.records.dpapi` file beside the code. Task data uses AES-256-GCM with a Windows user-protected key. Programs running as the same user may be able to read the records.
- Detailed steps and saved Pi sessions are removed on the next sweep or read after 30 days. The external index retains summaries **including final replies** until you clear completed records in that conversation. Favorites use browser local storage.
- Running Pi sessions use temporary plaintext files. A crash or forced shutdown can leave those files behind. A session may include unredacted model and tool content. Normal completion removes the temporary directory.
- The event view hides command details. Other content is filtered on a best-effort basis. Review screenshots, transcripts and traces before sharing them. Avoid sensitive prompts, project names and task titles.
- The project lock coordinates participating writers in one installation. It does not provide rollback or coordinate other worktrees, editors or tools outside that installation. Stopping a task can leave partial changes.

## Reporting concerns

Use GitHub's private vulnerability reporting option if enabled. Otherwise open an issue asking for a private channel without technical details or personal information. Never post live data, keys, local URLs or session records.
