# Project Module Details (Phase 1)

## Data Layout

All persistent state is under `DATA_DIR`:

```txt
/data
├── orca.db
└── /<project_id>/
    ├── plans.db
    ├── ticket.db
    └── /tickets/
```

## Install Routine

Command:

```bash
pnpm run install
```

Behavior:

1. Reads `DATA_DIR` from env (default `./data`)
2. Creates `DATA_DIR` if missing
3. Creates `orca.db` if missing
4. Ensures `project_index` table exists

Output:

- First successful setup: `✓ Orca installed successfully.`
- Re-run: `✓ Orca already installed. Nothing to do.`

## `project_index` Schema

| Field | Type | Notes |
|---|---|---|
| id | INTEGER | PK, auto-increment |
| project_id | TEXT | Unique, 6-char uppercase ID |
| name | TEXT | Project name |
| description | TEXT | Project description |
| working_directory | TEXT | Absolute path to project code root |
| status | TEXT | `active` or `hold` |
| created_on | TEXT | ISO-8601 datetime |

## Project ID Rules

- Always 6 uppercase alphanumeric chars
- Multi-word: first 3 chars of first two words (`Interactive Map` -> `INTMAP`)
- Single word length >= 6: first 6 chars (`Tracker` -> `TRACKE`)
- Single word length < 6: padded with `X` (`App` -> `APPXXX`)
- Collision handling: replace last char with `2..9` (`INTMAP` -> `INTMA2` ... `INTMA9`)
- If exhausted: `409 Conflict`

## API

Base URL: `http://localhost:3000`

### Route Summary

- `GET /projects`
- `POST /projects`
- `GET /projects/:project_id`
- `DELETE /projects/:project_id`

### `POST /projects`

Create a new project.

Behavior:

- `working_directory` is treated as a base directory.
- If `working_directory` starts with `~`, it is expanded to the current user's home directory.
- Orca creates a project subfolder from `name` (slug format) and stores that full path in the DB.
- Orca also creates a per-project data folder at `DATA_DIR/<project_id>/`.

Request:

```json
{
  "name": "Interactive Map",
  "description": "A web-based interactive map tool",
  "working_directory": "~/projects"
}
```

Success (`201`):

```json
{
  "id": 1,
  "project_id": "INTMAP",
  "name": "Interactive Map",
  "description": "A web-based interactive map tool",
  "working_directory": "/home/user/projects/interactive-map",
  "status": "active",
  "created_on": "2026-03-07T10:00:00.000Z"
}
```

Errors:

- `400` `{ "error": "Missing required fields: name, description, working_directory" }`
- `400` `{ "error": "working_directory must be an absolute path" }`
- `409` `{ "error": "Could not generate a unique project_id for 'Interactive Map'. Try a different name." }`
- `500` `{ "error": "Internal server error" }`

### `GET /projects`

List all projects.

Optional filter:

- `?status=active`
- `?status=hold`

Success (`200`):

```json
[
  {
    "id": 1,
    "project_id": "INTMAP",
    "name": "Interactive Map",
    "description": "A web-based interactive map tool",
    "working_directory": "/home/user/projects/interactive-map",
    "status": "active",
    "created_on": "2026-03-07T10:00:00.000Z"
  }
]
```

Errors:

- `400` `{ "error": "status must be 'active' or 'hold'" }`

### `GET /projects/:project_id`

Get one project by `project_id`.

Success (`200`):

```json
{
  "id": 1,
  "project_id": "INTMAP",
  "name": "Interactive Map",
  "description": "A web-based interactive map tool",
  "working_directory": "/home/user/projects/interactive-map",
  "status": "active",
  "created_on": "2026-03-07T10:00:00.000Z"
}
```

Errors:

- `404` `{ "error": "Project not found" }`
- `500` `{ "error": "Internal server error" }`

### `DELETE /projects/:project_id`

Delete one project from `project_index` (DB only).

Behavior:

- Deletes the row in `orca.db` (`project_index` table).
- Removes Orca context folder from disk: `DATA_DIR/<project_id>/`.
- Does not remove the external project code folder in `project_index.working_directory`.

Success (`200`):

```json
{
  "project_id": "INTMAP",
  "deleted": true
}
```

Errors:

- `404` `{ "error": "Project not found" }`
- `500` `{ "error": "Internal server error" }`

## Notes

- No auth in Phase 1 (local trusted service).
- `ticket.db` is created per project in Phase 1, schema deferred to Phase 2.
