# Optional project guidance for Agent Sidecar

Use this only when the user asks for an external coding agent and allows the task material to reach its provider. Confirm that the host supplied CODEX_THREAD_ID. If absent, stop and explain that a conversation-specific panel cannot be opened.

From the approved project directory, run `node "$HOME/agent-sidecar/board.cjs"` and use its full conversation URL. Only reuse an exact matching tab in the current conversation. Use `--home` for an explicit cross-chat search.

Run `node "$HOME/agent-sidecar/worker.cjs" flash read "task"` for inspection. Use `pro` or `m4` when requested and configured. Only use `native` for a trusted project with explicit permission for command execution and writes. Never fall back to another provider without permission.

Return the task ID and a summary. Use `steer`, `resume` and `result` with the original ID in its original conversation. Never restart a stopped task without a new request.
