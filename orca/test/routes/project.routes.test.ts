import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { Hono } from "hono";
import { projectRoutes } from "../../src/routes/project.routes.js";
import { createTestEnvironment, readJson } from "../helpers/test-env.js";

function createApp(): Hono {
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
		const created = await readJson<{ project_id: string }>(createResponse);

		const listResponse = await app.request("http://localhost/projects");
		assert.equal(listResponse.status, 200);
		assert.equal((await readJson<Array<{ project_id: string }>>(listResponse)).length, 1);

		const getResponse = await app.request(
			`http://localhost/projects/${created.project_id.toLowerCase()}`
		);
		assert.equal(getResponse.status, 200);
		assert.equal((await readJson<{ project_id: string }>(getResponse)).project_id, created.project_id);

		const createPlanResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans`,
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ name: "Route Plan" })
			}
		);
		assert.equal(createPlanResponse.status, 201);
		const createdPlan = await readJson<{ plan_id: string }>(createPlanResponse);

		const patchDocumentResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document`,
			{
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ goal: "Route goal" })
			}
		);
		assert.equal(patchDocumentResponse.status, 200);
		assert.equal((await readJson<{ goal: string }>(patchDocumentResponse)).goal, "Route goal");

		const getDocumentResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document`
		);
		assert.equal(getDocumentResponse.status, 200);
		assert.equal((await readJson<{ goal: string }>(getDocumentResponse)).goal, "Route goal");

		const getSectionResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/document/goal`
		);
		assert.equal(getSectionResponse.status, 200);
		assert.deepEqual(
			await readJson<{ plan_id: string; section_id: string; content: string }>(getSectionResponse),
			{ plan_id: createdPlan.plan_id, section_id: "goal", content: "Route goal" }
		);

		const patchStatusResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/status`,
			{
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ status: "in dev" })
			}
		);
		assert.equal(patchStatusResponse.status, 200);
		assert.equal((await readJson<{ status: string }>(patchStatusResponse)).status, "in dev");

		const conversationResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/conversation?sort=desc`
		);
		assert.equal(conversationResponse.status, 200);
		assert.deepEqual(await readJson<unknown[]>(conversationResponse), []);

		const previousClaudeBin = process.env.CLAUDE_BIN;
		const stubDir = path.join(env.rootDir, "bin");
		const stubBin = path.join(stubDir, "claude");
		const callCountFile = path.join(stubDir, "call-count");

		fs.mkdirSync(stubDir, { recursive: true });
		fs.writeFileSync(
			stubBin,
			[
				"#!/bin/sh",
				`COUNT_FILE="${callCountFile}"`,
				"COUNT=0",
				"if [ -f \"$COUNT_FILE\" ]; then",
				"  COUNT=$(cat \"$COUNT_FILE\")",
				"fi",
				"COUNT=$((COUNT + 1))",
				"printf '%s' \"$COUNT\" > \"$COUNT_FILE\"",
				"if [ \"$COUNT\" -eq 1 ]; then",
				"  cat <<'EOF'",
				"<tool-call>",
				'{"tool":"update_plan_section","input":{"section":"goal","content":"Route session goal"}}',
				"</tool-call>",
				"EOF",
				"else",
				"  printf '%s' 'Route session reply'",
				"fi"
			].join("\n"),
			{ mode: 0o755 }
		);

		process.env.CLAUDE_BIN = stubBin;

		try {
			const sessionResponse = await app.request(
				`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/session`,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ message: "Plan this session route." })
				}
			);
			assert.equal(sessionResponse.status, 200);
			const sessionPayload = await readJson<{
				plan_id: string;
				message: string;
				from: string;
				tool_calls: Array<{ name: string; input: Record<string, unknown> }>;
			}>(sessionResponse);
			assert.equal(sessionPayload.plan_id, createdPlan.plan_id);
			assert.equal(sessionPayload.message, "Route session reply");
			assert.equal(sessionPayload.from, "Jarred");
			assert.equal(sessionPayload.tool_calls.length, 1);
			assert.equal(sessionPayload.tool_calls[0]?.name, "update_plan_section");
			assert.deepEqual(sessionPayload.tool_calls[0]?.input, {
				project_id: created.project_id,
				plan_id: createdPlan.plan_id,
				section: "goal",
				content: "Route session goal"
			});
		} finally {
			if (previousClaudeBin === undefined) {
				delete process.env.CLAUDE_BIN;
			} else {
				process.env.CLAUDE_BIN = previousClaudeBin;
			}
		}

		const deleteResponse = await app.request(`http://localhost/projects/${created.project_id}`, {
			method: "DELETE"
		});
		assert.equal(deleteResponse.status, 200);
		assert.deepEqual(
			await readJson<{ project_id: string; deleted: boolean }>(deleteResponse),
			{ project_id: created.project_id, deleted: true }
		);
	} finally {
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
	} finally {
		env.cleanup();
	}
});

test("project session route surfaces Claude login failures", async () => {
	const env = createTestEnvironment("project-routes-session-auth");
	const app = createApp();

	try {
		const createResponse = await app.request("http://localhost/projects", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				name: "Session Auth Project",
				description: "HTTP fixture",
				working_directory: env.workspaceDir
			})
		});
		assert.equal(createResponse.status, 201);
		const created = await readJson<{ project_id: string }>(createResponse);

		const createPlanResponse = await app.request(
			`http://localhost/projects/${created.project_id}/plans`,
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ name: "Session Auth Plan" })
			}
		);
		assert.equal(createPlanResponse.status, 201);
		const createdPlan = await readJson<{ plan_id: string }>(createPlanResponse);

		const previousClaudeBin = process.env.CLAUDE_BIN;
		const stubDir = path.join(env.rootDir, "bin");
		const stubBin = path.join(stubDir, "claude");

		fs.mkdirSync(stubDir, { recursive: true });
		fs.writeFileSync(
			stubBin,
			['#!/bin/sh', "printf '%s' 'Not logged in · Please run /login' >&2", "exit 1"].join(
				"\n"
			),
			{ mode: 0o755 }
		);

		process.env.CLAUDE_BIN = stubBin;

		try {
			const sessionResponse = await app.request(
				`http://localhost/projects/${created.project_id}/plans/${createdPlan.plan_id}/session`,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ message: "Plan this session route." })
				}
			);
			assert.equal(sessionResponse.status, 503);
			assert.deepEqual(await readJson<{ error: string }>(sessionResponse), {
				error: "Claude CLI is not logged in. Run `claude /login` and retry the planning session."
			});
		} finally {
			if (previousClaudeBin === undefined) {
				delete process.env.CLAUDE_BIN;
			} else {
				process.env.CLAUDE_BIN = previousClaudeBin;
			}
		}
	} finally {
		env.cleanup();
	}
});
