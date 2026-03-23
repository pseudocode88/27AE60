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
test("project routes handle project CRUD and nested plan endpoints", async () => {
    const env = createTestEnvironment("project-routes");
    const app = createApp();
    try {
        const createResponse = await app.request("http://localhost/projects", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                name: "Route Project",
                description: "HTTP fixture",
                working_directory: env.workspaceDir
            })
        });
        assert.equal(createResponse.status, 201);
        const created = await readJson(createResponse);
        const listResponse = await app.request("http://localhost/projects");
        assert.equal(listResponse.status, 200);
        assert.equal((await readJson(listResponse)).length, 1);
        const getResponse = await app.request(`http://localhost/projects/${created.project_id.toLowerCase()}`);
        assert.equal(getResponse.status, 200);
        assert.equal((await readJson(getResponse)).project_id, created.project_id);
        const createPlanResponse = await app.request(`http://localhost/projects/${created.project_id}/plans`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "Route Plan" })
        });
        assert.equal(createPlanResponse.status, 201);
        const createdPlan = await readJson(createPlanResponse);
        const patchDocumentResponse = await app.request(`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ goal: "Route goal" })
        });
        assert.equal(patchDocumentResponse.status, 200);
        assert.equal((await readJson(patchDocumentResponse)).goal, "Route goal");
        const getDocumentResponse = await app.request(`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document`);
        assert.equal(getDocumentResponse.status, 200);
        assert.equal((await readJson(getDocumentResponse)).goal, "Route goal");
        const getSectionResponse = await app.request(`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document/goal`);
        assert.equal(getSectionResponse.status, 200);
        assert.deepEqual(await readJson(getSectionResponse), { plan_id: createdPlan.plan_id, section_id: "goal", content: "Route goal" });
        const patchStatusResponse = await app.request(`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/status`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ status: "plan approved" })
        });
        assert.equal(patchStatusResponse.status, 200);
        assert.equal((await readJson(patchStatusResponse)).status, "plan approved");
        const conversationResponse = await app.request(`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/conversation?sort=desc`);
        assert.equal(conversationResponse.status, 200);
        assert.deepEqual(await readJson(conversationResponse), []);
        const deleteResponse = await app.request(`http://localhost/projects/${created.project_id}`, {
            method: "DELETE"
        });
        assert.equal(deleteResponse.status, 200);
        assert.deepEqual(await readJson(deleteResponse), { project_id: created.project_id, deleted: true });
    }
    finally {
        env.cleanup();
    }
});
test("project routes return service errors as HTTP responses", async () => {
    const env = createTestEnvironment("project-routes-errors");
    const app = createApp();
    try {
        const badCreateResponse = await app.request("http://localhost/projects", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "", description: "", working_directory: "relative" })
        });
        assert.equal(badCreateResponse.status, 400);
        const missingProjectResponse = await app.request("http://localhost/projects/MISSING");
        assert.equal(missingProjectResponse.status, 404);
        const filteredListResponse = await app.request("http://localhost/projects?status=draft");
        assert.equal(filteredListResponse.status, 400);
    }
    finally {
        env.cleanup();
    }
});
