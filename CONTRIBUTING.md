# Contributing

English, Chinese and Japanese reports are welcome. Start with the [sample workspace](demo/server.cjs). You can work on the dashboard with Node.js 24 and a browser without any provider account.

## A short first change

1. Run `node demo/server.cjs`, open the printed URL and search for `checkout`.
2. Reproduce the issue with fictional data. Include the screen width and a redacted screenshot for visual changes.
3. Keep the patch focused. Mention changes to data retention, network access or permissions in your pull request.
4. Run the relevant checks below. Say which ones you could not run.

Useful first contributions include keyboard navigation in the narrow view, translating UI strings and improving the empty state when a provider is missing. Discuss larger adapter changes before implementing them.

## Tests

- `npm test` runs on Windows with Node.js 24+ and Windows PowerShell. It uses temporary files, a fake CLI and an ephemeral local port. No paid API is required.
- `npm run test:rpc` additionally requires Pi 1.10.0 and Git Bash. It exercises a real Pi client with an empty test profile and a loopback model stub. The test writes a sample JavaScript file and runs it in a disposable directory. Leave `CC_TEST_NETWORK` unset for offline testing.
- For browser integration, install Playwright and Chromium separately, set `CC_TEST_PLAYWRIGHT` to the module's absolute path and `CC_TEST_CHROME` to the browser executable. Run the RPC test again. `node demo/capture.cjs` uses these variables to regenerate screenshots and verify search, steer and resume.
- There are no live provider keys in CI. Experimental Claude Code and Codex CLI adapters require separate testing on your own account.

## Source map

| File | Responsibility |
| --- | --- |
| `board.cjs`, `directory.cjs` | Conversation URLs, loopback server, search and historical summaries |
| `home.*`, `panel.*` | Conversation finder, task detail, summaries and controls |
| `worker.cjs`, `providers.cjs`, `cli.cjs` | Agent launch, local provider resolution, CLI discovery |
| `events.cjs`, `collab.cjs` | Tool events, redaction, Pi RPC and writer coordination |
| `vault.cjs`, `guard.cjs`, `Job.cs` | Protected storage, process lifetime and worker slots |
| `demo/` | In-memory fixtures and browser checks |
| `demo/tour/` | Public interactive tour, translations and static site build |

## Preview the public tour

Run `node demo/tour/build.cjs` with Node.js 24+ to create `dist/`. The build reads fictional tasks from the local demo on a temporary loopback port. The generated page uses its own in-memory data and never connects to a worker. Serve only `dist/` with a local static server. The live tour uses the root of the `gh-pages` branch.

Run `node demo/tour/test.cjs` with the Playwright settings above. It checks search, the return path, the code diff, simulated follow-ups, reset and language switching. It blocks unexpected network requests. If you edit the panel, rerun both commands before updating the tour.

Never submit live runs, credentials, account databases or personal conversation files. Contributions are distributed under the [MIT license](LICENSE).
