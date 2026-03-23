import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { getPlansDbPath } from "../../src/plan/plan.db.js";
import { PlanServiceError, toHttpError as toPlanHttpError } from "../../src/plan/plan.errors.js";
import { createPlan, getPlanDocument, getPlanSection, listConversationHistory, listPlans, updatePlanDocument, updatePlanStatus } from "../../src/plan/plan.service.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("plan service manages plans using normalized ids and validated input", () => {
    const env = createTestEnvironment("plan-service");
    const project = createProject({
        name: "Plan Service Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        const plan = createPlan(project.project_id.toLowerCase(), { name: "  Service Plan  " });
        assert.equal(plan.plan_id, "PL1");
        assert.equal(plan.name, "Service Plan");
        const updated = updatePlanDocument(project.project_id.toLowerCase(), plan.plan_id.toLowerCase(), {
            goal: "Ship it",
            acceptance: "- [ ] Works"
        });
        assert.equal(updated.goal, "Ship it");
        const plansDb = new Database(getPlansDbPath(project.project_id));
        try {
            const numericPlan = plansDb
                .prepare("SELECT id FROM plan_index WHERE plan_id = ?")
                .get(plan.plan_id);
            plansDb
                .prepare('INSERT INTO plan_conversation_history (plan_id, message, "from", created_on) VALUES (?, ?, ?, ?)')
                .run(numericPlan.id, "First", "Human", "2026-03-23T01:00:00.000Z");
            plansDb
                .prepare('INSERT INTO plan_conversation_history (plan_id, message, "from", created_on) VALUES (?, ?, ?, ?)')
                .run(numericPlan.id, "Second", "Tool Call", "2026-03-23T02:00:00.000Z");
        }
        finally {
            plansDb.close();
        }
        assert.deepEqual(listPlans(project.project_id).map((entry) => entry.plan_id), ["PL1"]);
        assert.equal(getPlanDocument(project.project_id, "pl1").acceptance, "- [ ] Works");
        assert.deepEqual(getPlanSection(project.project_id, "pl1", "goal"), {
            plan_id: "PL1",
            section_id: "goal",
            content: "Ship it"
        });
        assert.equal(updatePlanStatus(project.project_id, "pl1", { status: "ready for dev" }).status, "ready for dev");
        assert.deepEqual(listConversationHistory(project.project_id, "pl1", "desc").map((message) => message.message), ["Second", "First"]);
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("plan service error mapping preserves plan service errors", () => {
    assert.deepEqual(toPlanHttpError(new PlanServiceError(400, "Bad request")), { status: 400, message: "Bad request" });
    assert.deepEqual(toPlanHttpError(new Error("boom")), {
        status: 500,
        message: "Internal server error"
    });
});
