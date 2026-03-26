import { callClaude } from "../adapter/claude.js";
import { agentTools } from "../agent/tools.js";
import {
	buildJarredContext,
	type JarredSkill
} from "../agent/jarred/context-builder.js";
import { PlanServiceError } from "../plan/plan.errors.js";
import { addConversationMessage } from "../plan/plan.service.js";
import { getProjectByProjectId } from "../project/project.service.js";
import type {
	PlanSessionToolCall,
	RunPlanSessionInput,
	RunPlanSessionResult
} from "./plan-session.types.js";

type AgentToolName = keyof typeof agentTools;

type ParsedToolCall = {
	name: string;
	input: Record<string, unknown>;
};

type PlanSessionDependencies = {
	callAgent?: (contextMessage: string, options: { cwd: string }) => Promise<string>;
	now?: () => string;
	maxToolCalls?: number;
};

type ValidatedRunPlanSessionInput = {
	message: string;
	skill: JarredSkill;
};

const DEFAULT_SKILL: JarredSkill = "planner";
const DEFAULT_CONTINUATION_MESSAGE = "Continue from the latest tool output.";
const DEFAULT_MAX_TOOL_CALLS = 8;
const TOOL_CALL_PATTERN = /<tool-call>\s*([\s\S]*?)\s*<\/tool-call>/g;

export async function runPlanSession(
	projectId: string,
	planId: string,
	rawInput: Partial<RunPlanSessionInput>,
	dependencies: PlanSessionDependencies = {}
): Promise<RunPlanSessionResult> {
	try {
		const normalizedProjectId = projectId.toUpperCase();
		const normalizedPlanId = planId.toUpperCase();
		const input = validateRunPlanSessionInput(rawInput);
		const toolCalls: PlanSessionToolCall[] = [];
		const project = getProjectByProjectId(normalizedProjectId);
		const callAgent =
			dependencies.callAgent ??
			((contextMessage: string, options: { cwd: string }) =>
				callClaude(contextMessage, {
					cwd: options.cwd,
					binPath: process.env.CLAUDE_BIN || undefined
				}));
		const now = dependencies.now ?? (() => new Date().toISOString());
		const maxToolCalls = dependencies.maxToolCalls ?? DEFAULT_MAX_TOOL_CALLS;

		addConversationMessage(normalizedProjectId, normalizedPlanId, {
			message: input.message,
			from: "Human",
			created_on: now()
		});

		let nextMessage = input.message;
		let executedToolCallCount = 0;

		while (executedToolCallCount <= maxToolCalls) {
			const contextMessage = buildJarredContext({
				project_id: normalizedProjectId,
				plan_id: normalizedPlanId,
				skill: input.skill,
				message: nextMessage
			});
			const agentResponse = (
				await callAgent(contextMessage, { cwd: project.working_directory })
			).trim();
			const parsedToolCalls = parseToolCalls(agentResponse);

			if (!parsedToolCalls) {
				addConversationMessage(normalizedProjectId, normalizedPlanId, {
					message: agentResponse,
					from: "Jarred",
					created_on: now()
				});

				return {
					plan_id: normalizedPlanId,
					message: agentResponse,
					from: "Jarred",
					tool_calls: toolCalls
				};
			}

			if (executedToolCallCount + parsedToolCalls.length > maxToolCalls) {
				throw new Error(`Plan session exceeded ${maxToolCalls} chained tool calls`);
			}

			for (const parsedToolCall of parsedToolCalls) {
				const executedToolCall = executeToolCall(
					normalizedProjectId,
					normalizedPlanId,
					parsedToolCall
				);

				toolCalls.push(executedToolCall);
				addConversationMessage(normalizedProjectId, normalizedPlanId, {
					message: formatToolCallMessage(executedToolCall),
					from: "Tool Call",
					created_on: now()
				});
			}

			executedToolCallCount += parsedToolCalls.length;
			nextMessage = DEFAULT_CONTINUATION_MESSAGE;
		}

		throw new Error("Plan session did not produce a final response");
	} catch (error) {
		throw toPlanSessionError(error);
	}
}

function validateRunPlanSessionInput(
	rawInput: Partial<RunPlanSessionInput>
): ValidatedRunPlanSessionInput {
	const message = rawInput.message?.trim();

	if (!message) {
		throw new Error("Missing required field: message");
	}

	const skill = rawInput.skill ?? DEFAULT_SKILL;

	if (skill !== "planner") {
		throw new Error("skill must be 'planner'");
	}

	return { message, skill };
}

function parseToolCalls(response: string): ParsedToolCall[] | null {
	const matches = [...response.matchAll(TOOL_CALL_PATTERN)];

	if (matches.length === 0) {
		return null;
	}

	return matches.map((match) => parseToolCall(match[1] ?? ""));
}

function parseToolCall(bodyBlock: string): ParsedToolCall {
	const body = stripOptionalCodeFence(bodyBlock).trim();

	if (!body) {
		throw new Error("Jarred returned an empty tool call");
	}

	const record = parseToolCallRecord(body);
	const rawName = record.tool ?? record.name ?? record.function;
	const rawInput = record.input ?? record.arguments ?? record.args ?? {};

	if (typeof rawName !== "string" || rawName.trim().length === 0) {
		throw new Error("Jarred tool call is missing a tool name");
	}

	if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
		throw new Error("Jarred tool call input must be a JSON object");
	}

	return {
		name: rawName.trim(),
		input: { ...(rawInput as Record<string, unknown>) }
	};
}

function parseToolCallRecord(body: string): Record<string, unknown> {
	try {
		const parsed = JSON.parse(body);

		if (!parsed || typeof parsed !== "object") {
			throw new Error("Jarred returned an invalid tool call payload");
		}

		return parsed as Record<string, unknown>;
	} catch {
		return parseLabeledToolCall(body);
	}
}

function parseLabeledToolCall(body: string): Record<string, unknown> {
	const toolMatch = body.match(/(?:^|\n)tool:\s*([^\n]+)/u);
	const inputMatch = body.match(/(?:^|\n)input:\s*([\s\S]*)$/u);

	if (!toolMatch || !inputMatch) {
		throw new Error("Jarred returned an invalid tool call payload");
	}

	const toolName = toolMatch[1]?.trim();
	const inputBody = inputMatch[1]?.trim();

	if (!toolName || !inputBody) {
		throw new Error("Jarred returned an invalid tool call payload");
	}

	let input: unknown;

	try {
		input = JSON.parse(inputBody);
	} catch {
		throw new Error("Jarred returned an invalid tool call payload");
	}

	if (!input || typeof input !== "object" || Array.isArray(input)) {
		throw new Error("Jarred tool call input must be a JSON object");
	}

	return {
		tool: toolName,
		input
	};
}

function stripOptionalCodeFence(value: string): string {
	return value.replace(/^```(?:json)?\s*/u, "").replace(/\s*```$/u, "");
}

function executeToolCall(
	projectId: string,
	planId: string,
	toolCall: ParsedToolCall
): PlanSessionToolCall {
	if (!isAgentToolName(toolCall.name)) {
		throw new Error(`Unsupported tool call: ${toolCall.name}`);
	}

	const normalizedInput = {
		project_id: projectId,
		plan_id: planId,
		...toolCall.input
	};
	const output = agentTools[toolCall.name](normalizedInput as never);

	return {
		name: toolCall.name,
		input: normalizedInput,
		output
	};
}

function isAgentToolName(value: string): value is AgentToolName {
	return value in agentTools;
}

function formatToolCallMessage(toolCall: PlanSessionToolCall): string {
	return [
		`tool: ${toolCall.name}`,
		`input: ${JSON.stringify(toolCall.input)}`,
		`output: ${JSON.stringify(toolCall.output)}`
	].join("\n");
}

function toPlanSessionError(error: unknown): Error {
	if (error instanceof PlanServiceError) {
		return error;
	}

	if (!(error instanceof Error)) {
		return new PlanServiceError(500, "Internal server error");
	}

	if (/not logged in\b/i.test(error.message) && /\/login\b/i.test(error.message)) {
		return new PlanServiceError(
			503,
			"Claude CLI is not logged in. Run `claude /login` and retry the planning session."
		);
	}

	if (/CLI binary not found/i.test(error.message) || /spawn .+ ENOENT/i.test(error.message)) {
		return new PlanServiceError(
			503,
			"Claude CLI is not available. Install it or set `CLAUDE_BIN` to a valid executable."
		);
	}

	if (/timed out/i.test(error.message)) {
		return new PlanServiceError(504, error.message);
	}

	return error;
}
