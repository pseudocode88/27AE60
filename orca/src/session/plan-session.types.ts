import type { JarredSkill } from "../agent/jarred/context-builder.js";

export type RunPlanSessionInput = {
	message: string;
	skill?: JarredSkill;
};

export type PlanSessionToolCall = {
	name: string;
	input: Record<string, unknown>;
	output: unknown;
};

export type RunPlanSessionResult = {
	plan_id: string;
	message: string;
	from: "Jarred";
	tool_calls: PlanSessionToolCall[];
};
