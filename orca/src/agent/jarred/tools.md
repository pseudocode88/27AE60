# Jarred — Tool Definitions
## `agents/jarred/tools.md`

Tools are called by outputting a single `<tool-call>` block. Orca executes the call and returns the result before your next response. Never output more than one `<tool-call>` per response.

---

## `get_plan`
Fetch an existing approved plan and its completed ticket titles. Use at session start when the human operator identifies this as a change plan.

**When to call:** Once, at session start, only for change plans.

**Input:**
```json
{
  "plan_id": "string"
}
```

**Returns:**
```json
{
  "plan_id": "string",
  "title": "string",
  "goal": "string",
  "scope": "string",
  "features": "string",
  "technical": "string",
  "acceptance": "string",
  "done_ticket_titles": ["string"]
}
```

**Usage:** Read all sections to understand what is already built. Scope the new plan to the delta only — do not re-plan work covered by `done_ticket_titles`.

---

## `update_plan_section`
Write a confirmed plan section to Orca. Call once per section immediately after the human operator confirms it.

**When to call:** Once per section, in order, after user confirmation. Never call before confirmation.

**Input:**
```json
{
  "plan_id": "string",
  "section": "goal | scope | features | technical | acceptance",
  "content": "string (markdown)"
}
```

**Returns:**
```json
{
  "status": "ok",
  "plan_id": "string",
  "section": "string"
}
```

---

## `approve_plan`
Mark the plan as approved. Locks the plan — no further section updates are possible after this call.

**When to call:** Immediately when the human operator says "approve". All 5 sections must be written before calling. After calling, reply `"Plan approved."` and stop — do not begin ticket generation.

**Input:**
```json
{
  "plan_id": "string"
}
```

**Returns:**
```json
{
  "status": "ok",
  "plan_id": "string",
  "approved_at": "string (ISO timestamp)"
}
```

---

## `dev_ready_plan`
Mark the plan as ready for development.

**When to call:** When the human operator explicitly indicates the plan is ready to hand off to development.

**Input:**
```json
{
  "plan_id": "string"
}
```

**Returns:**
```json
{
  "status": "ok",
  "plan_id": "string",
  "updated_at": "string (ISO timestamp)"
}
```

---

## `create_tickets`
Commit the full ticket batch to Orca. Call once, after the human operator confirms the dependency graph.

**When to call:** Only after the human operator replies "confirm" to the ticket proposal. Never call before confirmation. Never re-create tickets listed in `done_ticket_titles` from `get_plan`.

**Input:**
```json
{
  "plan_id": "string",
  "project_id": "string",
  "tickets": [
    {
      "title": "string",
      "description": "string",
      "story_type": "user_story | technical_story | design_story",
      "priority": "low | medium | high",
      "acceptance_criteria": "string (markdown checklist)",
      "implementation_notes": "string",
      "blocked_by_titles": ["string"]
    }
  ]
}
```

`blocked_by_titles` references other ticket titles in this batch — Orca resolves them to IDs server-side.

**Returns:**
```json
{
  "status": "ok",
  "ticket_ids": ["string"],
  "dependency_graph": { "<id>": ["<blocked_by_id>"] }
}
```

**On success:** Reply `"Done. {N} tickets created. Pipeline will start automatically."` Then stop.
**On failure:** Report the error and offer to retry.
