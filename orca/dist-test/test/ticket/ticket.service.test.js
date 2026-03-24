import assert from "node:assert/strict";
import test from "node:test";
import { createPlan, updatePlanStatus } from "../../src/plan/plan.service.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";
import { TicketServiceError, toHttpError as toTicketHttpError } from "../../src/ticket/ticket.errors.js";
import { createTicket, createTicketsBatch, deleteTicket, getTicket, listTickets, updateTicket, updateTicketStatus } from "../../src/ticket/ticket.service.js";
test("ticket service manages ticket CRUD, filtering, and status transitions", () => {
    const env = createTestEnvironment("ticket-service");
    const project = createProject({
        name: "Ticket Service Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        const plan = createPlan(project.project_id, { name: "Ticket Plan" });
        updatePlanStatus(project.project_id, plan.plan_id, { status: "plan approved" });
        const first = createTicket(project.project_id.toLowerCase(), {
            plan_id: plan.plan_id.toLowerCase(),
            project_id: project.project_id.toLowerCase(),
            title: "Setup ticket schema",
            description: "As Jarred, I want ticket storage so the team can persist work items.",
            story_type: "technical_story",
            priority: "high",
            acceptance_criteria: "- [ ] Table exists",
            implementation_notes: "Use plans.db and keep the schema local to the project.",
            blocked_by: []
        });
        assert.equal(first.status, "todo");
        assert.equal(first.project_id, project.project_id);
        const second = createTicket(project.project_id, {
            plan_id: plan.plan_id,
            project_id: project.project_id,
            title: "Add ticket routes",
            description: "As Jarred, I want API routes so tickets can be created and updated.",
            story_type: "user_story",
            priority: "medium",
            acceptance_criteria: "- [ ] Routes exist",
            implementation_notes: "Nest under project routes.",
            blocked_by: [first.id]
        });
        assert.equal(listTickets(project.project_id, { plan_id: plan.plan_id }).total, 2);
        assert.deepEqual(listTickets(project.project_id, { status: "todo" }).tickets.map((ticket) => ticket.id), [
            first.id,
            second.id
        ]);
        assert.throws(() => updateTicketStatus(project.project_id, second.id, { status: "in-progress" }), (error) => error instanceof TicketServiceError &&
            error.status === 422 &&
            error.message === "blocked_by_incomplete");
        assert.equal(updateTicketStatus(project.project_id, first.id, { status: "in-progress" }).status, "in-progress");
        assert.equal(updateTicketStatus(project.project_id, first.id, { status: "review" }).status, "review");
        assert.equal(updateTicketStatus(project.project_id, first.id, { status: "done" }).status, "done");
        assert.equal(updateTicketStatus(project.project_id, second.id, { status: "in-progress" }).status, "in-progress");
        assert.throws(() => deleteTicket(project.project_id, first.id), (error) => error instanceof TicketServiceError &&
            error.status === 409 &&
            error.message === "has_dependents");
        const updated = updateTicket(project.project_id, second.id, {
            title: "Add HTTP ticket routes",
            blocked_by: []
        });
        assert.equal(updated.title, "Add HTTP ticket routes");
        assert.deepEqual(updated.blocked_by, []);
        assert.equal(getTicket(project.project_id, second.id).title, "Add HTTP ticket routes");
        assert.deepEqual(deleteTicket(project.project_id, second.id), {
            status: "ok",
            deleted_id: second.id
        });
        assert.deepEqual(deleteTicket(project.project_id, first.id), {
            status: "ok",
            deleted_id: first.id
        });
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("ticket batch creation resolves blocked_by_titles within a transaction", () => {
    const env = createTestEnvironment("ticket-batch");
    const project = createProject({
        name: "Ticket Batch Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        const plan = createPlan(project.project_id, { name: "Ticket Batch Plan" });
        const result = createTicketsBatch(project.project_id, {
            project_id: project.project_id,
            plan_id: plan.plan_id,
            tickets: [
                {
                    title: "Setup schema",
                    description: "Story A",
                    story_type: "technical_story",
                    priority: "high",
                    acceptance_criteria: "- [ ] Done",
                    implementation_notes: "Schema first.",
                    blocked_by_titles: []
                },
                {
                    title: "Add routes",
                    description: "Story B",
                    story_type: "user_story",
                    priority: "medium",
                    acceptance_criteria: "- [ ] Done",
                    implementation_notes: "Routes second.",
                    blocked_by_titles: ["Setup schema"]
                }
            ]
        });
        assert.equal(result.ticket_ids.length, 2);
        assert.deepEqual(result.dependency_graph[result.ticket_ids[0] ?? ""], []);
        assert.deepEqual(result.dependency_graph[result.ticket_ids[1] ?? ""], [result.ticket_ids[0]]);
        assert.throws(() => createTicketsBatch(project.project_id, {
            project_id: project.project_id,
            plan_id: plan.plan_id,
            tickets: [
                {
                    title: "Broken batch",
                    description: "Story",
                    story_type: "technical_story",
                    priority: "high",
                    acceptance_criteria: "- [ ] Done",
                    implementation_notes: "Fail.",
                    blocked_by_titles: ["Missing title"]
                }
            ]
        }), (error) => error instanceof TicketServiceError &&
            error.status === 422 &&
            error.message === "unresolved_blocked_by_titles");
        assert.equal(listTickets(project.project_id, { plan_id: plan.plan_id }).total, 2);
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("ticket service error mapping preserves ticket service errors", () => {
    assert.deepEqual(toTicketHttpError(new TicketServiceError(422, "invalid_transition", { allowed: [] })), { status: 422, message: "invalid_transition", details: { allowed: [] } });
    assert.deepEqual(toTicketHttpError(new Error("boom")), {
        status: 500,
        message: "Internal server error"
    });
});
