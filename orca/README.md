# Orca (27AE60)

Orca is the local backend engine for 27AE60.

In Phase 1, it provides:

- Install/bootstrap routine for local data + SQLite DB
- Project lifecycle API: create, list, get
- Plan session API with per-project `plans.db`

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
