import assert from "node:assert/strict";
import test from "node:test";
import { Hono } from "hono";
import { projectRoutes } from "../../src/routes/project.routes.js";
import { createTestEnvironment, readJson } from "../helpers/test-env.js";
function createApp() {
    const app = new Hono();
    app.route("/projects", projectRoutes);
    return app;
}
test("ticket routes handle CRUD, filtering, batch creation, and transition errors", async () => {
    const env = createTestEnvironment("ticket-routes");
    const app = createApp();
    try {
        const createProjectResponse = await app.request("http://localhost/projects", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                name: "Ticket Route Project",
                description: "HTTP fixture",
                working_directory: env.workspaceDir
            })
        });
        assert.equal(createProjectResponse.status, 201);
        const project = await readJson(createProjectResponse);
        const createPlanResponse = await app.request(`http://localhost/projects/${project.project_id}/plans`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "Ticket Route Plan" })
        });
        assert.equal(createPlanResponse.status, 201);
        const plan = await readJson(createPlanResponse);
        const createTicketResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                project_id: project.project_id,
                plan_id: plan.plan_id,
                title: "Create route ticket",
                description: "As Jarred, I want route coverage so ticket APIs are reachable.",
                story_type: "technical_story",
                priority: "high",
                acceptance_criteria: "- [ ] Returns 201",
                implementation_notes: "Use nested routes.",
                blocked_by: []
            })
        });
        assert.equal(createTicketResponse.status, 201);
        const firstTicket = await readJson(createTicketResponse);
        assert.equal(firstTicket.status, "todo");
        const batchResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets/batch`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                project_id: project.project_id,
                plan_id: plan.plan_id,
                tickets: [
                    {
                        title: "Batch one",
                        description: "First batch ticket",
                        story_type: "technical_story",
                        priority: "medium",
                        acceptance_criteria: "- [ ] First",
                        implementation_notes: "First notes",
                        blocked_by_titles: []
                    },
                    {
                        title: "Batch two",
                        description: "Second batch ticket",
                        story_type: "user_story",
                        priority: "low",
                        acceptance_criteria: "- [ ] Second",
                        implementation_notes: "Second notes",
                        blocked_by_titles: ["Batch one"]
                    }
                ]
            })
        });
        assert.equal(batchResponse.status, 201);
        const batchPayload = await readJson(batchResponse);
        assert.equal(batchPayload.ticket_ids.length, 2);
        const listResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets?plan_id=${plan.plan_id}&status=todo`);
        assert.equal(listResponse.status, 200);
        assert.equal((await readJson(listResponse)).total, 3);
        const getTicketResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets/${firstTicket.id}`);
        assert.equal(getTicketResponse.status, 200);
        assert.equal((await readJson(getTicketResponse)).id, firstTicket.id);
        const invalidTransitionResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets/${firstTicket.id}/status`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ status: "done" })
        });
        assert.equal(invalidTransitionResponse.status, 422);
        assert.deepEqual(await readJson(invalidTransitionResponse), {
            error: "invalid_transition",
            from: "todo",
            to: "done",
            allowed: ["in-progress"]
        });
        const patchTicketResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets/${firstTicket.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title: "Updated route ticket" })
        });
        assert.equal(patchTicketResponse.status, 200);
        assert.equal((await readJson(patchTicketResponse)).title, "Updated route ticket");
        const dependentDeleteResponse = await app.request(`http://localhost/projects/${project.project_id}/tickets/${batchPayload.ticket_ids[0]}`, { method: "DELETE" });
        assert.equal(dependentDeleteResponse.status, 409);
        assert.deepEqual(await readJson(dependentDeleteResponse), {
            error: "has_dependents",
            depended_on_by: [batchPayload.ticket_ids[1] ?? ""]
        });
    }
    finally {
        env.cleanup();
    }
});
