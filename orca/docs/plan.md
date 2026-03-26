# Plan Module Details

## Data Layout

Each project gets its own planning database under `DATA_DIR/<project_id>/plans.db`.

```txt
/data
├── orca.db
└── /<project_id>/
    └── plans.db
```

## Tables

### `plan_index`

| Field | Type | Notes |
|---|---|---|
| id | INTEGER | PK, auto-increment |
| plan_id | TEXT | Public ID derived from row id (`PL1`, `PL2`, ...) |
| name | TEXT | Plan name |
| status | TEXT | `draft`, `plan approved`, `ready for dev`, `in dev`, `in review`, `done`, `on hold`, `archived` |
| created_on | TEXT | ISO-8601 datetime |
| modified_on | TEXT | ISO-8601 datetime |

### `plan_document`

| Field | Type | Notes |
|---|---|---|
| id | INTEGER | PK, auto-increment |
| plan_id | INTEGER | FK to `plan_index.id`, unique |
| goal | TEXT | Goal / problem statement |
| scope | TEXT | Scope (in/out), markdown |
| features | TEXT | Feature breakdown / sub-modules, markdown |
| technical | TEXT | Technical approach & architecture notes, markdown |
| acceptance | TEXT | Acceptance criteria, markdown |
| tickets | TEXT | Embedded ticket breakdown, markdown |
| assignee | TEXT | Plan-level assignee |
| reviewer | TEXT | Plan-level reviewer |
| supersedes | INTEGER | Nullable FK to `plan_index.id` |

### `plan_conversation_history`

| Field | Type | Notes |
|---|---|---|
| id | INTEGER | PK, auto-increment |
| plan_id | INTEGER | FK to `plan_index.id` |
| message | TEXT | Conversation message body |
| from | TEXT | `Human`, `Jarred`, `Tool Call` |
| created_on | TEXT | ISO-8601 datetime |

## API

Base URL: `http://localhost:3000/projects/:project_id/plans`

### Route Summary

- `POST /`
- `GET /`
- `GET /:plan_id/document`
- `GET /:plan_id/document/:section_id`
- `PATCH /:plan_id/status`
- `GET /:plan_id/conversation`
- `POST /:plan_id/session`
- `PATCH /:plan_id/document`

### `POST /`

Create a new plan and its blank document.

Request:

```json
{
  "name": "Authentication Refactor"
}
```

Success (`201`):

```json
{
  "id": 1,
  "plan_id": "PL1",
  "name": "Authentication Refactor",
  "status": "draft",
  "created_on": "2026-03-22T10:00:00.000Z",
  "modified_on": "2026-03-22T10:00:00.000Z"
}
```

Errors:

- `400` `{ "error": "Missing required field: name" }`
- `404` `{ "error": "Project not found" }`

### `GET /`

List all plans for a project.

Success (`200`):

```json
[
  {
    "id": 1,
    "plan_id": "PL1",
    "name": "Authentication Refactor",
    "status": "draft",
    "created_on": "2026-03-22T10:00:00.000Z",
    "modified_on": "2026-03-22T10:00:00.000Z"
  }
]
```

### `GET /:plan_id/document`

Get all document sections for a plan.

Success (`200`):

```json
{
  "id": 1,
  "plan_id": 1,
  "goal": "",
  "scope": "",
  "features": "",
  "technical": "",
  "acceptance": "",
  "supersedes": null
}
```

### `GET /:plan_id/document/:section_id`

Get one document section by section identifier.

Valid `section_id` values:

- `goal`
- `scope`
- `features`
- `technical`
- `acceptance`

Success (`200`):

```json
{
  "plan_id": "PL1",
  "section_id": "goal",
  "content": "Define the authentication goals."
}
```

Errors:

- `400` `{ "error": "section_id must be one of: goal, scope, features, technical, acceptance" }`

### `PATCH /:plan_id/status`

Update plan status.

Request:

```json
{
  "status": "in dev"
}
```

Success (`200`):

```json
{
  "id": 1,
  "plan_id": "PL1",
  "name": "Authentication Refactor",
  "status": "in dev",
  "created_on": "2026-03-22T10:00:00.000Z",
  "modified_on": "2026-03-22T10:30:00.000Z"
}
```

Errors:

- `400` `{ "error": "status must be one of: 'draft', 'plan approved', 'ready for dev', 'in dev', 'in review', 'done', 'on hold', 'archived'" }`

### `GET /:plan_id/conversation`

Get conversation history for a plan.

Query params:

- `sort=asc` (default)
- `sort=desc`

Success (`200`):

```json
[
  {
    "id": 1,
    "plan_id": 1,
    "message": "Let's refine scope.",
    "from": "Human",
    "created_on": "2026-03-22T10:05:00.000Z"
  }
]
```

Errors:

- `400` `{ "error": "sort must be 'asc' or 'desc'" }`

### `POST /:plan_id/session`

Run a plan chat turn for Jarred. The server stores the human message, calls Claude with the built Jarred context, executes any returned tool calls in order, stores each tool output, and returns the final Jarred reply for the UI. If Jarred returns multiple `<tool-call>` blocks in one response, Orca treats them as a FIFO queue and executes the whole batch before requesting Jarred's next reply.

Request:

```json
{
  "message": "We need a session module for plans."
}
```

Optional fields:

- `skill`: `planner` (default)

Success (`200`):

```json
{
  "plan_id": "PL1",
  "message": "What is the core user outcome for this session flow?",
  "from": "Jarred",
  "tool_calls": [
    {
      "name": "update_plan_section",
      "input": {
        "project_id": "AUTHRF",
        "plan_id": "PL1",
        "section": "goal",
        "content": "Support guided planning."
      },
      "output": {
        "status": "ok",
        "plan_id": "PL1",
        "section": "goal"
      }
    }
  ]
}
```

Errors:

- `400` `{ "error": "Missing required field: message" }`
- `400` `{ "error": "skill must be 'planner'" }`
- `404` `{ "error": "Plan not found" }`

### `PATCH /:plan_id/document`

Update one or more document sections.

Request:

```json
{
  "goal": "Support structured planning sessions.",
  "scope": "- In: merged plan storage\n- Out: unrelated project creation changes",
  "tickets": "### 1. Store plan tickets\n- Depends on: none",
  "assignee": "dev-a",
  "reviewer": "review-a",
  "supersedes": 2
}
```

Success (`200`):

```json
{
  "id": 1,
  "plan_id": 1,
  "goal": "Support structured planning sessions.",
  "scope": "- In: plan storage\n- Out: unrelated project creation changes",
  "features": "",
  "technical": "",
  "acceptance": "",
  "supersedes": 2
}
```

Errors:

- `400` `{ "error": "Provide at least one document field: goal, scope, features, technical, acceptance, supersedes" }`
- `400` `{ "error": "supersedes references a missing plan" }`
