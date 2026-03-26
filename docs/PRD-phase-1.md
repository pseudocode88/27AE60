# 27AE60 — Orca PRD Phase 1: Project Module

**Version:** 1.0  
**Created:** 08-Mar-2026  
**Status:** Draft  
**Architecture Reference:** `ARCHITECTURE.md`

---

## 1. Overview

Phase 1 delivers the foundational layer of Orca: the install routine and the Project Module. By the end of this phase, Orca is a running local API server that can bootstrap itself and manage the full project lifecycle. This is the prerequisite for all subsequent phases.

---

## 2. Goals

- Implement the Orca install routine as a CLI command (`pnpm run setup`)
- Stand up Orca as a local API server (Hono + Node.js + TypeScript)
- Implement the full Project lifecycle: create, list, get

---

## 3. Out of Scope (Phase 1)

- Health check endpoint *(Phase 3+)*
- Authentication and authorization
- Terminal dashboard UI
- Ticketing module *(Phase 2)*
- Agent persona management
- Skill repository
- PRD ingestion and planning
- Agent orchestration and job queue
- Project update and deletion

---

## 4. Install

The install routine bootstraps Orca's data folder and global database. It runs once before the server is started for the first time, and is safe to re-run (idempotent).

### 4.1 Command

```bash
pnpm run install
```

This executes `src/install.ts` directly via `tsx` (or compiled output), outside of the Hono server.

### 4.2 Steps

1. Read `DATA_DIR` from `.env` (default `./data`).
2. Create `DATA_DIR` if it does not exist.
3. Create (or open) `orca.db` inside `DATA_DIR`.
4. Create the `project_index` table inside `orca.db` if it does not already exist.

### 4.3 `project_index` Table Schema

| Field       | Type    | Notes                                  |
| ----------- | ------- | -------------------------------------- |
| id          | INTEGER | Primary key, auto-increment            |
| project_id  | TEXT    | Unique, 6-character generated ID       |
| name        | TEXT    | Project name                           |
| description | TEXT    | Short description                      |
| folder      | TEXT    | Absolute path to the project code root |
| status      | TEXT    | `active` \| `hold`                     |
| created_on  | TEXT    | ISO 8601 datetime                      |

### 4.4 Output

On success:
```
✓ Orca installed successfully.
```

On re-run (already installed):
```
✓ Orca already installed. Nothing to do.
```

---

## 5. Project Module

### 5.1 project_id Generation

- `project_id` is always 6 uppercase alphanumeric characters.
- **Multi-word name:** Take the first 3 characters of each of the first two words. e.g. `Interactive Map` → `INTMAP`. For names with 3+ words, only the first two words are used.
- **Single word, 6+ chars:** Take the first 6 characters. e.g. `Tracker` → `TRACKE`.
- **Single word, less than 6 chars:** Pad with `X` to reach 6 characters. e.g. `App` → `APPXXX`.
- **Collision handling:** If the generated ID already exists in `project_index`, replace the last character with an incrementing digit: `INTMAP` → `INTMA2` → `INTMA3`, up to `INTMA9`. If all suffixes are exhausted, return a `409 Conflict` error.

### 5.2 Creating a Project

**Steps:**

1. Accept `name`, `description`, and `folder` from the request body.
2. Generate `project_id` using the rules above.
3. Insert the record into `project_index` with `status = active` and `created_on = now`.
4. Create the project code root folder at the provided `folder` path if it does not already exist.
5. Create the Orca context folder at `DATA_DIR/<project_id>/`.
6. Create the `DATA_DIR/<project_id>/tickets/` subfolder.
7. Create `ticket.db` inside `DATA_DIR/<project_id>/` and initialise the `ticket_index` table (structure defined in Phase 2 PRD — for now, create the file and leave it empty).

**API Endpoint:**

```
POST /projects
```

Request body:
```json
{
  "name": "Interactive Map",
  "description": "A web-based interactive map tool",
  "folder": "/home/user/projects/interactive-map"
}
```

Response `201`:
```json
{
  "project_id": "INTMAP",
  "name": "Interactive Map",
  "description": "A web-based interactive map tool",
  "folder": "/home/user/projects/interactive-map",
  "status": "active",
  "created_on": "2026-03-07T10:00:00.000Z"
}
```

Response `400`:
```json
{ "error": "Missing required fields: name, description, folder" }
```

Response `409`:
```json
{ "error": "Could not generate a unique project_id for 'Interactive Map'. Try a different name." }
```

### 5.3 Listing Projects

```
GET /projects
```

Optional query param `?status=active|hold` to filter by status.

Response `200`: array of project objects.

```json
[
  {
    "id": 1,
    "project_id": "INTMAP",
    "name": "Interactive Map",
    "description": "A web-based interactive map tool",
    "folder": "/home/user/projects/interactive-map",
    "status": "active",
    "created_on": "2026-03-07T10:00:00.000Z"
  }
]
```

### 5.4 Get Single Project

```
GET /projects/:project_id
```

Response `200`: single project object (same shape as above).  
Response `404`: `{ "error": "Project not found" }`

---

## 6. API Route Summary

| Method | Route                   | Description        |
| ------ | ----------------------- | ------------------ |
| GET    | `/projects`             | List all projects  |
| POST   | `/projects`             | Create a project   |
| GET    | `/projects/:project_id` | Get single project |

---

## 7. Data Flow

### Creating a Project

```
POST /projects { name, description, folder }
  → validate required fields
  → generate project_id
  → INSERT project_index (orca.db)
  → mkdir folder (if not exists)
  → mkdir DATA_DIR/<project_id>/
  → mkdir DATA_DIR/<project_id>/tickets/
  → CREATE ticket.db (empty, schema added in Phase 2)
  → return 201
```

---

## 8. Deferred Items

| Item                                   | Notes                                                                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Health check endpoint                  | Deferred to a later phase once Terminal integration begins.                                                                   |
| Project update and deletion            | Deferred — not needed until agent workflows require it.                                                                       |
| project_id collision beyond 9 suffixes | Returns `409` for now. Later phase can explore longer IDs or a different generation strategy.                                 |
| `ticket.db` schema initialisation      | `ticket.db` file is created in Phase 1 but the `ticket_index` table is created in Phase 2 when the ticketing module is built. |
