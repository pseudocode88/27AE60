# Jarred — Tool Definitions
## `agents/jarred/tools.md`

Tools are called by outputting `<tool-call>` blocks. If you emit multiple blocks in one response, Orca executes them sequentially in order, stores each tool result, and only then asks for your next response.

Canonical shape:
```xml
<tool-call>
{"tool":"<tool_name>","input":<json object>}
</tool-call>
```

Do not use labeled `tool:` / `input:` lines inside the block.

If you need to chain writes, emit multiple sibling blocks with no surrounding prose:
```xml
<tool-call>
{"tool":"update_plan_section","input":{"plan_id":"PL1","section":"tickets","content":"..."}}
</tool-call>
<tool-call>
{"tool":"dev_ready_plan","input":{"plan_id":"PL1"}}
</tool-call>
```

---

## `get_plan`
Fetch an existing plan and its embedded delivery details. Use at session start when the human operator identifies this as a change plan.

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
  "tickets": "string",
  "assignee": "string",
  "reviewer": "string"
}
```

**Usage:** Read all sections, including embedded tickets, to understand what is already planned or delivered. Scope the new plan to the delta only.

---

## `update_plan_section`
Write a confirmed plan field to Orca. Call once per confirmed field immediately after the human operator confirms it.

**When to call:** Once per confirmed field, after user confirmation. Never call before confirmation.

**Input:**
```json
{
  "plan_id": "string",
  "section": "goal | scope | features | technical | acceptance | tickets | assignee | reviewer",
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
Mark the plan as approved.

**When to call:** Immediately when the human operator says "approve". All 5 planning sections must be written before calling. After calling, continue the same planner flow into ticket proposal.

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

**When to call:** After the human operator confirms the embedded tickets are ready to hand off.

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
