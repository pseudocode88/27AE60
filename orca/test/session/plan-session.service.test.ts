import assert from "node:assert/strict";
import test from "node:test";
import { getPlanDocument, listConversationHistory } from "../../src/plan/plan.service.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createPlan } from "../../src/plan/plan.service.js";
import { runPlanSession } from "../../src/session/plan-session.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";

test("runPlanSession persists human input, executes tool calls, and stores the final Jarred reply", async () => {
	const env = createTestEnvironment("plan-session-service");
	const project = createProject({
		name: "Plan Session Project",
		description: "Fixture",
		working_directory: env.workspaceDir
	});

	try {
		const plan = createPlan(project.project_id, { name: "Session Plan" });
		const agentResponses = [
			[
				"<tool-call>",
				'{"tool":"update_plan_section","input":{"section":"goal","content":"Support a guided plan session flow."}}',
				"</tool-call>"
			].join("\n"),
			"Goal captured. Next I need the in-scope and out-of-scope boundaries."
		];
		const observedContexts: string[] = [];
		const observedCwds: string[] = [];

		const result = await runPlanSession(
			project.project_id.toLowerCase(),
			plan.plan_id.toLowerCase(),
			{ message: "We need to plan the session module." },
			{
				callAgent: async (contextMessage, options) => {
					observedContexts.push(contextMessage);
					observedCwds.push(options.cwd);
					const nextResponse = agentResponses.shift();

					if (!nextResponse) {
						throw new Error("No stub response available");
					}

					return nextResponse;
				},
				now: (() => {
					const timestamps = [
						"2026-03-23T01:00:00.000Z",
						"2026-03-23T01:00:01.000Z",
						"2026-03-23T01:00:02.000Z"
					];

					return () => timestamps.shift() ?? "2026-03-23T01:00:03.000Z";
				})()
			}
		);

		assert.equal(result.plan_id, plan.plan_id);
		assert.equal(
			result.message,
			"Goal captured. Next I need the in-scope and out-of-scope boundaries."
		);
		assert.deepEqual(result.tool_calls, [
			{
				name: "update_plan_section",
				input: {
					project_id: project.project_id,
					plan_id: plan.plan_id,
					section: "goal",
					content: "Support a guided plan session flow."
				},
				output: {
					status: "ok",
					plan_id: plan.plan_id,
					section: "goal"
				}
			}
		]);
		assert.equal(
			getPlanDocument(project.project_id, plan.plan_id).goal,
			"Support a guided plan session flow."
		);
		assert.deepEqual(
			listConversationHistory(project.project_id, plan.plan_id, "asc").map((message) => ({
				from: message.from,
				message: message.message
			})),
			[
				{ from: "Human", message: "We need to plan the session module." },
				{
					from: "Tool Call",
					message:
						'tool: update_plan_section\ninput: {"project_id":"' +
						project.project_id +
						'","plan_id":"' +
						plan.plan_id +
						'","section":"goal","content":"Support a guided plan session flow."}\noutput: {"status":"ok","plan_id":"' +
						plan.plan_id +
						'","section":"goal"}'
				},
				{
					from: "Jarred",
					message: "Goal captured. Next I need the in-scope and out-of-scope boundaries."
				}
			]
		);
		assert.equal(observedContexts.length, 2);
		assert.deepEqual(observedCwds, [project.working_directory, project.working_directory]);
		assert.match(observedContexts[0] ?? "", /<message>\nWe need to plan the session module\.\n<\/message>/);
		assert.match(
			observedContexts[1] ?? "",
			/<conversation-history>[\s\S]*Tool Call: tool: update_plan_section/
		);
	} finally {
		deleteProjectByProjectId(project.project_id);
		env.cleanup();
	}
});

test("runPlanSession accepts labeled tool-call blocks and persists the tool execution", async () => {
	const env = createTestEnvironment("plan-session-service-labeled-tool-call");
	const project = createProject({
		name: "Plan Session Labeled Project",
		description: "Fixture",
		working_directory: env.workspaceDir
	});

	try {
		const plan = createPlan(project.project_id, { name: "Session Plan" });
		const agentResponses = [
			[
				"<tool-call>",
				"tool: update_plan_section",
				"input: {",
				`  "plan_id": "${plan.plan_id}",`,
				'  "section": "goal",',
				'  "content": "Persist labeled tool-call blocks."',
				"}",
				"</tool-call>"
			].join("\n"),
			"Goal stored from labeled tool call."
		];

		const result = await runPlanSession(project.project_id, plan.plan_id, {
			message: "Store the goal using the documented tool-call shape."
		}, {
			callAgent: async () => {
				const nextResponse = agentResponses.shift();

				if (!nextResponse) {
					throw new Error("No stub response available");
				}

				return nextResponse;
			},
			now: (() => {
				const timestamps = [
					"2026-03-23T02:00:00.000Z",
					"2026-03-23T02:00:01.000Z",
					"2026-03-23T02:00:02.000Z"
				];

				return () => timestamps.shift() ?? "2026-03-23T02:00:03.000Z";
			})()
		});

		assert.equal(result.message, "Goal stored from labeled tool call.");
		assert.equal(getPlanDocument(project.project_id, plan.plan_id).goal, "Persist labeled tool-call blocks.");
		assert.deepEqual(
			listConversationHistory(project.project_id, plan.plan_id, "asc").map((message) => message.from),
			["Human", "Tool Call", "Jarred"]
		);
	} finally {
		deleteProjectByProjectId(project.project_id);
		env.cleanup();
	}
});

test("runPlanSession executes multiple tool-call blocks from one agent response in order", async () => {
	const env = createTestEnvironment("plan-session-service-multi-tool-call");
	const project = createProject({
		name: "Plan Session Multi Tool Project",
		description: "Fixture",
		working_directory: env.workspaceDir
	});

	try {
		const plan = createPlan(project.project_id, { name: "Session Plan" });
		const agentResponses = [
			[
				"<tool-call>",
				'{"tool":"update_plan_section","input":{"section":"tickets","content":"### 1. Setup foundation"}}',
				"</tool-call>",
				"",
				"<tool-call>",
				'{"tool":"dev_ready_plan","input":{}}',
				"</tool-call>"
			].join("\n"),
			"Tickets stored and the plan is ready for development."
		];
		const observedContexts: string[] = [];

		const result = await runPlanSession(project.project_id, plan.plan_id, {
			message: "Store the tickets and mark the plan dev-ready."
		}, {
			callAgent: async (contextMessage) => {
				observedContexts.push(contextMessage);
				const nextResponse = agentResponses.shift();

				if (!nextResponse) {
					throw new Error("No stub response available");
				}

				return nextResponse;
			},
			now: (() => {
				const timestamps = [
					"2026-03-23T03:00:00.000Z",
					"2026-03-23T03:00:01.000Z",
					"2026-03-23T03:00:02.000Z",
					"2026-03-23T03:00:03.000Z"
				];

				return () => timestamps.shift() ?? "2026-03-23T03:00:04.000Z";
			})()
		});

		assert.equal(result.message, "Tickets stored and the plan is ready for development.");
		assert.deepEqual(
			result.tool_calls.map((toolCall) => toolCall.name),
			["update_plan_section", "dev_ready_plan"]
		);
		assert.equal(
			getPlanDocument(project.project_id, plan.plan_id).tickets,
			"### 1. Setup foundation"
		);
		assert.equal(observedContexts.length, 2);
		assert.match(
			observedContexts[1] ?? "",
			/<conversation-history>[\s\S]*Tool Call: tool: update_plan_section[\s\S]*Tool Call: tool: dev_ready_plan/
		);
		assert.deepEqual(
			listConversationHistory(project.project_id, plan.plan_id, "asc").map((message) => message.from),
			["Human", "Tool Call", "Tool Call", "Jarred"]
		);
	} finally {
		deleteProjectByProjectId(project.project_id);
		env.cleanup();
	}
});
