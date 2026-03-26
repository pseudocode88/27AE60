# 27AE60 — Orca Architecture

**Created:** 08-Mar-2026  
**Status:** Living Document

---

## 1. Overview

Orca is the core backend engine of the 27AE60 personal agent development system. It runs as a local HTTP server, exposing a REST API that the Terminal dashboard and external agents communicate with. Orca owns all state — projects, tickets, agent context — and is the single point of control for the system.

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Runtime | Node.js |
| Framework | Hono |
| Language | TypeScript |
| Database | SQLite (`better-sqlite3`) |
| Data folder | `/data` (local filesystem) |
| Internal agents | Claude CLI subprocesses (owned by Orca) |
| Package manager | pnpm |
| Config | `.env` file |

---

## 3. Configuration

All runtime configuration is managed via a `.env` file in the project root:

```
PORT=3000
DATA_DIR=./data
ANTHROPIC_API_KEY=<key>
CLAUDE_MODEL=claude-sonnet-4-20250514
```

---

## 4. Data Folder Structure

All persistent state lives under `DATA_DIR`. Orca creates and manages this structure — nothing outside of Orca should write to it directly.

```
/data
├── orca.db                    ← global database (project_index table)
└── /<project_id>/
    ├── ticket.db              ← per-project ticket index database
    └── /tickets/
        └── <ticket_id>.md     ← ticket body markdown files
```

---

## 5. Source Code Structure

```
src/
├── server.ts                  ← Hono app init, route registration, env loading
├── install.ts                 ← install logic (bootstrap /data, orca.db, project_index)
├── db.ts                      ← orca.db connection helper (open/close per request)
├── skills/
│   ├── skill-scribe.md        ← system prompt for Ticket Scribe (file read/write agent)
│   └── skill-briefer.md       ← system prompt for Ticket Briefer (summary agent)
├── project/
│   ├── project.routes.ts      ← Hono route handlers for /projects
│   ├── project.service.ts     ← business logic (create, list, get, project_id generation)
│   └── project.types.ts       ← TypeScript interfaces for Project
└── ticket/
    ├── ticket.routes.ts       ← Hono route handlers for /tickets
    ├── ticket.service.ts      ← business logic (create, update, close, delete)
    ├── ticket.db.ts           ← ticket.db connection helper (open/close per request)
    ├── ticket.scribe.ts       ← Claude CLI subprocess wrapper (Scribe + Briefer invocations)
    └── ticket.types.ts        ← TypeScript interfaces for Ticket
```

---

## 6. DB Connection Strategy

Both `db.ts` (orca.db) and `ticket.db.ts` (per-project ticket.db) open a connection at the start of each request and close it on completion. Connection pooling is deferred to a later phase.

---

## 7. Internal Agent Architecture

Orca uses Claude CLI as internal subprocess agents for ticket markdown file operations. Two agents exist, each driven by a skill file in `src/skills/`:

- **Ticket Scribe** (`skill-scribe.md`) — handles creating and updating ticket markdown files.
- **Ticket Briefer** (`skill-briefer.md`) — read-only agent that produces a dependency brief from all open ticket files.

Both are invoked via `ticket.scribe.ts`. Orca owns all subprocess invocations — external agents never touch the filesystem directly.

**Invocation pattern:**

```bash
claude \
  --model <CLAUDE_MODEL> \
  --system-prompt <skill-file-contents> \
  --allowedTools Read,Write,Grep \
  --print \
  "<task prompt>"
```

- `--print` runs Claude in non-interactive mode, output to stdout.
- `--allowedTools` is restricted to `Read`, `Write`, `Grep`.
- Subprocess `cwd` is scoped to `DATA_DIR/<project_id>/` — Claude can only access files within that project folder.
- **Timeout:** 30 seconds per invocation.

---

## 8. API Design Principles

- All endpoints return JSON unless explicitly noted (e.g. the `/tickets/summary` dependency brief returns `text/markdown`).
- All errors return an HTTP status code and a `{ "error": "<message>" }` JSON body.
- No authentication in Phase 1 — Orca is a local, trusted service.
- Route parameters accept either numeric `id` or string `ticket_id` / `project_id` where noted.

**Standard error codes:**

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Bad request / validation error |
| 404 | Resource not found |
| 409 | Conflict |
| 500 | Internal server error |
