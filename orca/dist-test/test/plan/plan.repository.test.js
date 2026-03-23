import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { getPlansDbPath } from "../../src/plan/plan.db.js";
import { PlanServiceError } from "../../src/plan/plan.errors.js";
import { getPlanDocument, getPlanSection, insertPlan, listConversationHistory, listPlans, updatePlanDocument, updatePlanStatus } from "../../src/plan/plan.repository.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("plan repository persists and reads plans, documents, and conversation history", () => {
    const env = createTestEnvironment("plan-repo");
    const project = createProject({
        name: "Plan Repo Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        const created = insertPlan(project.project_id, {
            name: "Repository Plan",
            createdOn: "2026-03-23T00:00:00.000Z"
        });
        const updated = updatePlanDocument(project.project_id, created.plan_id, {
            goal: "Goal",
            scope: "Scope",
            technical: "Technical details"
        }, "2026-03-23T00:10:00.000Z");
        const plansDb = new Database(getPlansDbPath(project.project_id));
        try {
            const numericPlan = plansDb
                .prepare("SELECT id FROM plan_index WHERE plan_id = ?")
                .get(created.plan_id);
            plansDb
                .prepare('INSERT INTO plan_conversation_history (plan_id, message, "from", created_on) VALUES (?, ?, ?, ?)')
                .run(numericPlan.id, "Newest", "Jarred", "2026-03-23T00:30:00.000Z");
            plansDb
                .prepare('INSERT INTO plan_conversation_history (plan_id, message, "from", created_on) VALUES (?, ?, ?, ?)')
                .run(numericPlan.id, "Oldest", "Human", "2026-03-23T00:20:00.000Z");
        }
        finally {
            plansDb.close();
        }
        assert.deepEqual(listPlans(project.project_id).map((plan) => plan.plan_id), [created.plan_id]);
        assert.equal(getPlanDocument(project.project_id, created.plan_id).goal, "Goal");
        assert.deepEqual(getPlanSection(project.project_id, created.plan_id, "technical"), {
            plan_id: created.plan_id,
            section_id: "technical",
            content: "Technical details"
        });
        assert.equal(updated.scope, "Scope");
        const approved = updatePlanStatus(project.project_id, created.plan_id, "plan approved", "2026-03-23T00:40:00.000Z");
        assert.equal(approved.status, "plan approved");
        assert.deepEqual(listConversationHistory(project.project_id, created.plan_id, "ASC").map((message) => message.message), ["Oldest", "Newest"]);
        assert.deepEqual(listConversationHistory(project.project_id, created.plan_id, "DESC").map((message) => message.message), ["Newest", "Oldest"]);
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("plan repository throws for missing plans and invalid supersedes references", () => {
    const env = createTestEnvironment("plan-repo-errors");
    const project = createProject({
        name: "Plan Repo Errors",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        assert.throws(() => getPlanDocument(project.project_id, "PL404"), /Plan not found/);
        const created = insertPlan(project.project_id, {
            name: "Repository Plan",
            createdOn: "2026-03-23T00:00:00.000Z"
        });
        assert.throws(() => updatePlanDocument(project.project_id, created.plan_id, { supersedes: 999 }, "2026-03-23T00:05:00.000Z"), (error) => error instanceof PlanServiceError &&
            error.status === 400 &&
            error.message === "supersedes references a missing plan");
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
