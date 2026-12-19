<p align="center"><img alt="Agent Sidecar · Watch the work. Steer the next step." src="docs/images/banner.svg" width="100%"></p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a></p>
<p align="center"><b>Windows</b> &nbsp;·&nbsp; Node.js 24+ &nbsp;·&nbsp; Pi RPC &nbsp;·&nbsp; <a href="LICENSE">MIT</a> &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contribute</a></p>

# Agent Sidecar

**Which agent changed checkout, and did it test the fix?** Open the conversation, inspect the edit, then ask the running agent to cover a double click. Come back tomorrow and continue the same Pi session.

Agent Sidecar gives external coding agents a local browser panel alongside Codex. Each chat gets its own link. A searchable index brings you back to the right conversation even when you only remember a filename.

**[Try it in your browser ↗](https://aisenbige30-source.github.io/agent-sidecar/?lang=en)** · [Download](https://github.com/aisenbige30-source/agent-sidecar/releases/latest) · [Connect a model](docs/SETUP.md) · [See the limits](SECURITY.md) · [Report a bug](https://github.com/aisenbige30-source/agent-sidecar/issues/new/choose)

The [interactive tour](https://aisenbige30-source.github.io/agent-sidecar/?lang=en) uses fictional tasks. Try **Inspect the edit**, then **Add a test**. Your input stays in this page. No installation, account or model key required.

<table>
<tr><th>Find the chat</th><th>Check the workers</th><th>Inspect a change</th></tr>
<tr>
<td valign="top" width="33%"><a href="docs/images/conversations.png"><img alt="Conversation search and activity filters" src="docs/images/conversations.png"></a></td>
<td valign="top" width="33%"><a href="docs/images/tasks.png"><img alt="DeepSeek and MiniMax tasks grouped by status" src="docs/images/tasks.png"></a></td>
<td valign="top" width="33%"><a href="docs/images/timeline.png"><img alt="Expanded checkout diff and follow-up control" src="docs/images/timeline.png"></a></td>
</tr>
</table>

*Real UI with fictional tasks. Click a screenshot for the full view. The interface currently uses Simplified Chinese.*

## Try the demo

With Node.js 24 or newer, run these commands in a terminal. No install step or API key is needed.

```sh
git clone https://github.com/aisenbige30-source/agent-sidecar.git
cd agent-sidecar
node demo/server.cjs
```

Open the printed loopback link. Search for **checkout**, open the matching task and expand the third step. Type a follow-up in **追加指令** (steer), then use **继续任务** (resume). Restart the demo to reset the sample data. The demo keeps everything in memory and never calls a model.

## What you can see

- **While it runs** — tool calls, reported file edits, progress messages and pending questions. Send a correction or stop the task.
- **After it finishes** — read the final reply, inspect recorded changes and resume a saved Pi session from its original project.
- **Across chats** — search task text, replies, projects or models. Pin a conversation and jump straight to the matching task.

| Adapter | Launch | Steer and resume | Credentials |
| --- | --- | --- | --- |
| Pi · DeepSeek Flash / Pro, MiniMax M4 | `read` or explicit `native` | Yes, when a session is available | CC Switch Pi provider |
| Claude Code · experimental | `read` or `edit` | No | Installed CLI |
| Codex CLI · experimental | `read` or `edit` | No | Installed CLI |

The panel tracks tasks launched through this repository's worker. It runs separately from built-in Codex cards. A follow-up sent from the panel stays there until the host retrieves the result. The adapters use your own accounts and may incur charges.

## Run a real task on Windows

Follow [setup and troubleshooting](docs/SETUP.md) first. From the project you want to review, in a Codex PowerShell session with its original `CODEX_THREAD_ID`, use the path to your clone.

```powershell
$sidecar = "$HOME/agent-sidecar"
node "$sidecar/doctor.cjs"
node "$sidecar/board.cjs"
node "$sidecar/worker.cjs" flash read "Trace the checkout retry path and list the relevant tests."
```

**Before using `native`**, review your Pi extensions and the target project. It enables commands, writes and network access with automatic tool approval. Files or prompts may reach the selected provider. Use trusted projects and a private Windows account.

Up to three workers can run per installation. Writers sharing a Git root or non-Git working directory take turns. An editor outside Sidecar can still modify those files. Detailed records and sessions expire after 30 days. Summaries including final replies stay until cleared.

## Build with us

Help with the [English and Japanese control guide](https://github.com/aisenbige30-source/agent-sidecar/issues/1), the [keyboard regression test](https://github.com/aisenbige30-source/agent-sidecar/issues/2) or a [small reproduction](CONTRIBUTING.md). The demo runs without any provider. Windows integration tests use a loopback model stub.

[Setup](docs/SETUP.md) · [Privacy and security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

Independent community project. No affiliation with the model providers or Codex.
