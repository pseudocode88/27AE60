# 27AE60 — Orca PRD Phase 2: Ticketing Module

**Version:** 1.0  
**Created:** 08-Mar-2026  
**Status:** Draft  
**Prerequisite:** Phase 1 complete (`PRD-phase-1.md`)  
**Architecture Reference:** `ARCHITECTURE.md`

---

## 1. Overview

Phase 2 builds the Ticketing Module on top of the Project Module from Phase 1. It introduces per-project ticket management, the internal Claude CLI agents (Ticket Scribe and Ticket Briefer), and the dependency brief endpoint for the planner agent.

---

## 2. Goals

- Implement the full Ticket lifecycle: create, read, list, update status, update blocked_by, delete/close
- Introduce Ticket Scribe — an internal Claude CLI agent that owns all ticket markdown file reads and writes
- Introduce Ticket Briefer — an internal Claude CLI agent that generates a dependency brief for the planner agent
- Expose a planner-friendly summary endpoint returning structured markdown

---

## 3. Out of Scope (Phase 2)

- Authentication and authorization
- Terminal dashboard UI
- Agent persona management
- Skill repository
- PRD ingestion and planning
- Agent orchestration and job queue
- Ticket filtering by assignee or reviewer
- Ticket reassignment
- Ticket Scribe failure rollback and retry logic *(Phase 3)*
- Database connection pooling *(Phase 3)*

---

## 4. Internal Claude CLI Agents

Orca uses Claude CLI as internal subprocess agents for all ticket markdown file operations. External agents never touch the filesystem directly — they call the Orca API, and Orca delegates file operations to these agents via `ticket.scribe.ts`.

### 4.1 Claude CLI Invocation Pattern

```bash
claude \
  --model <CLAUDE_MODEL> \
  --system-prompt <skill-file-contents> \
  --allowedTools Read,Write,Grep \
  --print \
  "<task prompt>"
```

- `--print` runs Claude in non-interactive mode, output to stdout.
- `--allowedTools` restricted to `Read`, `Write`, `Grep` — no web access, no shell execution.
- Subprocess `cwd` is scoped to `DATA_DIR/<project_id>/` — Claude can only access files within that project folder.
- **Timeout:** 30 seconds per invocation. On timeout, Orca returns `500`. No retry or rollback in Phase 2 *(deferred to Phase 3)*.

### 4.2 Ticket Scribe (`src/skills/skill-scribe.md`)

Handles creating and updating individual ticket markdown files.

**System prompt defines:**
- The full ticket markdown structure (all sections, headings, formatting rules — see Section 5.1).
- Comment format: `<author> (DD-MMM-YYYY HH:MM): <body>`, latest on top under `# Comments`.
- Rule: never alter sections outside the explicit scope of the task.
- Rule: always append comments, never overwrite existing ones.
- **Output pattern:** respond with only `OK` on success, or `ERROR: <reason>` on failure. No other output.

**Functions exposed by `ticket.scribe.ts`:**

| Function | Description |
|---|---|
| `scribe.createFile(path, title, body)` | Create the markdown file at `path` with the given `title` and `body`, then append a creation comment. |
| `scribe.appendComment(path, author, message)` | Append a comment to the `# Comments` section of the file at `path`. |

### 4.3 Ticket Briefer (`src/skills/skill-briefer.md`)

A read-only agent that scans all `todo` ticket markdown files and produces a structured markdown document — the **dependency brief** — for the planner agent.

**System prompt defines:**
- How to read and parse the `## Brief` section from each ticket file.
- The output format: the dependency brief document (see Section 4.4).
- Rule: read-only — never write or modify any file.
- **Output pattern:** respond with only the formatted markdown document, no preamble or commentary.

**Functions exposed by `ticket.scribe.ts`:**

| Function | Description |
|---|---|
| `briefer.generateBrief(projectDir)` | Read all `.md` files in `projectDir/tickets/`, extract `ticket_id`, `title`, and `## Brief` content, and return the formatted dependency brief. |

### 4.4 Dependency Brief Output Format

```markdown
# Ticket Summary — <project_id>
Generated: <DD-MMM-YYYY HH:MM>

## <ticket_id> — <title>
**Status:** todo
**Brief:** <content of ## Brief section>

## <ticket_id> — <title>
**Status:** todo
**Brief:** <content of ## Brief section>
```

- If a ticket's `## Brief` section is empty or missing, the line reads `**Brief:** (none)`.
- Returned with `Content-Type: text/markdown`.
- If no `todo` tickets exist, returns:

```markdown
# Ticket Summary — <project_id>
Generated: <DD-MMM-YYYY HH:MM>

No open tickets.
```

---

## 5. Ticketing Module

All ticket operations are scoped to a project via `project_id` in the URL.

### 5.1 Ticket Body Markdown Structure

Each ticket is a markdown file at `DATA_DIR/<project_id>/tickets/<ticket_id>.md`. This is the contract Ticket Scribe enforces on every file operation.

```markdown
# <Title>

## Brief
<What is being built or fixed and why — single paragraph>

## Tasks
- [ ] ...

## Acceptance Criteria
- [ ] ...

## Implementation Notes
<Executing agent fills in: what was done, key decisions made>

---

# Review

## Round - 1
### Issues Found
- ...

---

# Comments
- <author> (DD-MMM-YYYY HH:MM): <body>
```

**Section rules:**
- `## Brief` — single paragraph. First line is used as the brief extract for the dependency brief.
- `# Comments` — append only, latest entry on top. Never edited or deleted.
- `# Review` — added incrementally per review round. Round number is incremental.
- `## Implementation Notes` — written by the executing agent directly, not via Ticket Scribe.

### 5.2 `ticket_index` Table Schema

Initialised inside `DATA_DIR/<project_id>/ticket.db` (file created in Phase 1, table created in Phase 2).

| Field | Type | Notes |
|---|---|---|
| id | INTEGER | Primary key, auto-increment |
| ticket_id | TEXT | Unique 8-character short UUID |
| title | TEXT | Ticket title |
| type | TEXT | `feature` \| `issue` \| `chore` |
| body_path | TEXT | Absolute path to the ticket markdown file |
| blocked_by | TEXT | JSON array string of ticket_ids — default `'[]'` |
| status | TEXT | `todo` \| `in progress` \| `review` \| `done` \| `hold` — default `todo` |
| assignee | TEXT | Nullable — empty in Phase 2 |
| reviewer | TEXT | Nullable — empty in Phase 2 |
| created_on | TEXT | ISO 8601 datetime |
| modified_on | TEXT | ISO 8601 datetime |
| closed_on | TEXT | ISO 8601 datetime — nullable |

### 5.3 Creating a Ticket

**Steps:**

1. Validate `title`, `type`, `body` are present in the request.
2. Confirm `project_id` exists in `project_index`.
3. Generate an 8-character short UUID for `ticket_id`.
4. Insert the metadata row into `ticket_index` with `status = todo`, `blocked_by = blocked_by || '[]'`, `body_path = DATA_DIR/<project_id>/tickets/<ticket_id>.md`, `created_on = now`, `modified_on = now`.
5. Invoke `scribe.createFile(body_path, title, body)`.

**API Endpoint:**

```
POST /projects/:project_id/tickets
```

Request body:
```json
{
  "title": "Build map tile renderer",
  "type": "feature",
  "body": "## Brief\nRender OSM tiles on a canvas element\n\n## Tasks\n- [ ] Set up canvas\n\n## Acceptance Criteria\n- [ ] Tiles render within 2s",
  "blocked_by": ["e5f6g7h8"]
}
```

- `body` is a markdown string produced by the calling agent, passed to Ticket Scribe as-is.
- `blocked_by` is optional — defaults to `[]`.

Response `201`:
```json
{
  "ticket_id": "a1b2c3d4",
  "title": "Build map tile renderer",
  "type": "feature",
  "status": "todo",
  "body_path": "/data/INTMAP/tickets/a1b2c3d4.md",
  "blocked_by": ["e5f6g7h8"],
  "created_on": "2026-03-07T10:00:00.000Z",
  "modified_on": "2026-03-07T10:00:00.000Z",
  "closed_on": null
}
```

Response `400`: Missing required fields (`title`, `type`, `body`).  
Response `404`: Project not found.

### 5.4 Listing Tickets (Metadata Only)

```
GET /projects/:project_id/tickets
```

Optional query params:
- `?status=todo|in progress|review|done|hold` — filter by status.
- `?from=YYYY-MM-DD&to=YYYY-MM-DD` — filter by `created_on` date range.

Response `200`: array of ticket metadata objects (no body content).

### 5.5 Get Single Ticket (Metadata Only)

```
GET /projects/:project_id/tickets/:ticket_ref
```

`:ticket_ref` accepts either the numeric `id` or the `ticket_id` string.

Response `200`: single ticket metadata object.  
Response `404`: `{ "error": "Ticket not found" }`

### 5.6 Get Single Ticket with Body

```
GET /projects/:project_id/tickets/:ticket_ref?include=body
```

Body content is read directly from the markdown file via `fs.readFile` — not via Claude CLI.

Response `200`:
```json
{
  "ticket_id": "a1b2c3d4",
  "title": "Build map tile renderer",
  "status": "todo",
  "body_path": "/data/INTMAP/tickets/a1b2c3d4.md",
  "body_content": "# Build map tile renderer\n\n## Brief\n..."
}
```

### 5.7 Get Ticket Dependency Brief (for Planner Agent)

Invokes `briefer.generateBrief(projectDir)`. Ticket Briefer reads all `todo` ticket files and returns a structured markdown document.

```
GET /projects/:project_id/tickets/summary
```

Response `200` with `Content-Type: text/markdown` — the dependency brief document (see Section 4.4).  
Response `404`: Project not found.

### 5.8 Updating Ticket Status

**Steps:**

1. Validate the new status value against the allowed list.
2. Update `status` and `modified_on` in `ticket_index`.
3. If new status is `done`, run the closing routine (see 5.10).
4. Invoke `scribe.appendComment(body_path, "System", "Status changed to <new_status>")`.

```
PATCH /projects/:project_id/tickets/:ticket_ref/status
```

Request body:
```json
{ "status": "in progress" }
```

Response `200`: updated ticket metadata object.  
Response `400`: Invalid status value.  
Response `404`: Ticket not found.

### 5.9 Updating `blocked_by`

**Steps:**

1. Accept an array of `ticket_id` values.
2. Validate each `ticket_id` exists in `ticket_index`.
3. Replace `blocked_by` with the new JSON array string and update `modified_on`.
4. Invoke `scribe.appendComment(body_path, "System", "blocked_by updated to [<ids>]")`.

```
PATCH /projects/:project_id/tickets/:ticket_ref/blocked-by
```

Request body:
```json
{ "blocked_by": ["a1b2c3d4", "e5f6g7h8"] }
```

Response `200`: updated ticket metadata object.  
Response `400`: One or more `ticket_id` values not found.  
Response `404`: Ticket not found.

### 5.10 Closing a Ticket (status → done)

Triggered automatically when status is set to `done`.

**Steps:**

1. Set `closed_on = now` in `ticket_index`.
2. Find all tickets in the same project with `status = todo`.
3. For each, parse `blocked_by` and remove the closing `ticket_id` if present.
4. Write updated `blocked_by` back for any affected rows.

### 5.11 Deleting a Ticket

**Steps:**

1. Run the same `blocked_by` cleanup as 5.10 (steps 2–4).
2. Delete the row from `ticket_index`.
3. Delete the markdown file at `body_path`.

```
DELETE /projects/:project_id/tickets/:ticket_ref
```

Response `200`: `{ "success": true, "message": "Ticket deleted" }`  
Response `404`: Ticket not found.

---

## 6. API Route Summary

| Method | Route | Description |
|---|---|---|
| GET | `/projects/:project_id/tickets` | List tickets (metadata only) |
| GET | `/projects/:project_id/tickets/summary` | Dependency brief markdown (for planner agent) |
| POST | `/projects/:project_id/tickets` | Create a ticket |
| GET | `/projects/:project_id/tickets/:ref` | Get single ticket (metadata only) |
| GET | `/projects/:project_id/tickets/:ref?include=body` | Get ticket with full markdown body |
| PATCH | `/projects/:project_id/tickets/:ref/status` | Update ticket status |
| PATCH | `/projects/:project_id/tickets/:ref/blocked-by` | Update blocked_by |
| DELETE | `/projects/:project_id/tickets/:ref` | Delete a ticket |

---

## 7. Data Flow Examples

### Creating a Ticket

```
POST /projects/INTMAP/tickets { title, type, body, blocked_by }
  → validate project exists
  → generate ticket_id (8-char UUID)
  → INSERT ticket_index (ticket.db)
  → spawn Ticket Scribe (cwd: DATA_DIR/INTMAP/, allowedTools: Read,Write,Grep)
      system: skill-scribe.md
      task:   create file at body_path with title + body, append creation comment
      → Claude writes <ticket_id>.md
      → Claude appends: "System (DD-MMM-YYYY HH:MM): Ticket created"
      → stdout: OK
  → return 201
```

### Planner Agent Dependency Resolution

```
GET /projects/INTMAP/tickets/summary
  → spawn Ticket Briefer (cwd: DATA_DIR/INTMAP/, allowedTools: Read,Grep)
      system: skill-briefer.md
      task:   read all todo ticket files, return dependency brief markdown
      → stdout: formatted markdown document
  → return 200 text/markdown

Planner reads brief → reasons about dependencies
→ POST /projects/INTMAP/tickets { ..., blocked_by: ["e5f6g7h8"] }
```

### Closing a Ticket

```
PATCH /projects/INTMAP/tickets/a1b2c3d4/status { status: "done" }
  → UPDATE ticket_index: status=done, closed_on=now
  → SELECT all tickets WHERE status=todo
  → for each: remove a1b2c3d4 from blocked_by if present, UPDATE ticket_index
  → spawn Ticket Scribe: appendComment(body_path, "System", "Status changed to done")
  → return 200
```

---

## 8. Deferred Items

| Item | Notes |
|---|---|
| Ticket Scribe failure rollback and retry | On failure, Orca returns 500. A DB row may exist without a corresponding markdown file. Phase 3 should add a rollback step or a reconciliation check on startup. |
| DB connection pooling | Open/close per request in Phase 2. Evaluate pooling in Phase 3 if latency becomes a concern. |
| Ticket Briefer cross-referencing DB | Briefer reads markdown files only. A later phase could enrich the brief with live DB fields (e.g. `blocked_by`, `assignee`). |
| Claude CLI write scope restrictions | Phase 2 scopes `cwd` to the project folder. A later phase should evaluate finer-grained write path restrictions if needed. |
| Ticket filtering by assignee / reviewer | Not implemented in Phase 2. Deferred until agent assignment workflows are introduced. |
