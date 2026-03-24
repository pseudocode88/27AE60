# Orca (27AE60)

Orca is the local backend engine for 27AE60.

In Phase 1, it provides:

- Install/bootstrap routine for local data + SQLite DB
- Project lifecycle API: create, list, get
- Plan document + session API with per-project `plans.db`

## Tech Stack

- Node.js + TypeScript
- Hono
- SQLite (`better-sqlite3`)
- pnpm

## Configuration

Create `.env` in `orca/` (or copy from `.env.example`):

```env
PORT=3000
DATA_DIR=./data
ANTHROPIC_API_KEY=
CLAUDE_MODEL=claude-sonnet-4-20250514
CLAUDE_BIN=
```

`CLAUDE_BIN` is optional. Set it to an absolute path (for example `/opt/homebrew/bin/claude`) if the server process cannot find `claude` via `PATH`.

## CLI Adapters

The adapter layer lives in `src/adapter` and resolves `claude` and `codex` from `PATH` using `which`, falling back to the bare command name if needed.

Default arguments:

- `claude --dangerously-skip-permissions -p <message>`
- `codex exec --dangerously-bypass-approvals-and-sandbox --json <message>`

Each adapter returns trimmed `stdout` to the caller. Non-zero exits and timeouts are surfaced as errors.

## Install and Run

```bash
cd orca
pnpm install
pnpm run install
pnpm dev
```

Build/start:

```bash
pnpm build
pnpm start
```

## Project API Documentation

Detailed project module and API docs are in:

- `docs/project.md`
- `docs/plan.md`
