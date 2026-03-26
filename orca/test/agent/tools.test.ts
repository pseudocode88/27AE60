import assert from "node:assert/strict";
import test from "node:test";
import {
	agentTools,
	approve_plan,
	dev_ready_plan,
	get_plan,
	update_plan_section
} from "../../src/agent/tools.js";
import { getPlanDocument } from "../../src/plan/plan.service.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createPlan } from "../../src/plan/plan.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";

test("agent tools read and mutate merged plan state using normalized ids", () => {
	const env = createTestEnvironment("agent-tools");
	const project = createProject({
		name: "Agent Tool Project",
		description: "Fixture",
		working_directory: env.workspaceDir
	});

	try {
		const plan = createPlan(project.project_id, { name: "Agent Test Plan" });

		assert.deepEqual(
			update_plan_section({
				project_id: project.project_id.toLowerCase(),
				plan_id: plan.plan_id.toLowerCase(),
				section: "tickets",
				content: "### 1. Setup persistence\n- Depends on: none"
			}),
			{ status: "ok", plan_id: plan.plan_id, section: "tickets" }
		);
		assert.deepEqual(
			update_plan_section({
				project_id: project.project_id.toLowerCase(),
				plan_id: plan.plan_id.toLowerCase(),
				section: "assignee",
				content: "dev-a"
			}),
			{ status: "ok", plan_id: plan.plan_id, section: "assignee" }
		);
		assert.deepEqual(
			update_plan_section({
				project_id: project.project_id.toLowerCase(),
				plan_id: plan.plan_id.toLowerCase(),
				section: "reviewer",
				content: "review-a"
			}),
			{ status: "ok", plan_id: plan.plan_id, section: "reviewer" }
		);

		assert.deepEqual(
			get_plan({ project_id: project.project_id.toLowerCase(), plan_id: plan.plan_id.toLowerCase() }),
			{
				plan_id: plan.plan_id,
				title: "Agent Test Plan",
				goal: "",
				scope: "",
				features: "",
				technical: "",
				acceptance: "",
				tickets: "### 1. Setup persistence\n- Depends on: none",
				assignee: "dev-a",
				reviewer: "review-a"
			}
		);

		const approved = approve_plan({
			project_id: project.project_id.toLowerCase(),
			plan_id: plan.plan_id.toLowerCase()
		});
		assert.equal(approved.status, "ok");

		const ready = dev_ready_plan({
			project_id: project.project_id.toLowerCase(),
			plan_id: plan.plan_id.toLowerCase()
		});
		assert.equal(ready.status, "ok");
		assert.equal(getPlanDocument(project.project_id, plan.plan_id).tickets.includes("Setup persistence"), true);
		assert.deepEqual(Object.keys(agentTools).sort(), [
			"approve_plan",
			"dev_ready_plan",
			"get_plan",
			"update_plan_section"
		]);
	} finally {
		deleteProjectByProjectId(project.project_id);
		env.cleanup();
	}
});
