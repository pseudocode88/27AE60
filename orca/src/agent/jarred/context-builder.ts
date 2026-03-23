import { readFileSync } from "node:fs";
import { listPlans, getPlanDocument, listConversationHistory } from "../../plan/plan.service.js";
import type { PlanConversationMessage, PlanSectionKey } from "../../plan/plan.types.js";

export type JarredSkill = "planner" | "ticket-writer";

export type BuildJarredContextInput = {
	project_id: string;
	plan_id: string;
	skill: JarredSkill;
	message: string;
};

const SECTION_ORDER: PlanSectionKey[] = [
	"goal",
	"scope",
	"features",
	"technical",
	"acceptance"
];

const SKILL_FILE_BY_NAME: Record<JarredSkill, URL> = {
	planner: new URL("../skills/skill-planner.md", import.meta.url),
	"ticket-writer": new URL("../skills/skill-ticket-writer.md", import.meta.url)
};

const PERSONA_FILE = new URL("./persona.md", import.meta.url);
const TOOLS_FILE = new URL("./tools.md", import.meta.url);

export function buildJarredContext(input: BuildJarredContextInput): string {
	const projectId = normalizeId(input.project_id);
	const planId = normalizeId(input.plan_id);
	const plan = listPlans(projectId).find((entry) => entry.plan_id === planId);

	if (!plan) {
		throw new Error(`Plan not found: ${planId}`);
	}

	const document = getPlanDocument(projectId, planId);
	const conversationHistory = listConversationHistory(projectId, planId, "asc");

	return [
		wrapTag(
			"attributes",
			[
				`project_id: ${projectId}`,
				`plan_id: ${planId}`,
				`plan_name: ${plan.name}`,
				`plan_status: ${plan.status}`,
				`selected_skill: ${input.skill}`
			].join("\n")
		),
		wrapTag("system-instruction", readMarkdown(PERSONA_FILE)),
		wrapTag("skill", readMarkdown(SKILL_FILE_BY_NAME[input.skill])),
		wrapTag("tool-definition", readMarkdown(TOOLS_FILE)),
		wrapTag("working-memory", formatWorkingMemory(document)),
		wrapTag("conversation-history", formatConversationHistory(conversationHistory)),
		wrapTag("message", input.message)
	].join("\n");
}

function normalizeId(value: string): string {
	return value.toUpperCase();
}

function readMarkdown(fileUrl: URL): string {
	return readFileSync(fileUrl, "utf8").trim();
}

function formatWorkingMemory(document: ReturnType<typeof getPlanDocument>): string {
	const sections = SECTION_ORDER.flatMap((section) => {
		const content = document[section].trim();

		if (!content) {
			return [];
		}

		return [`## ${capitalize(section)}\n${content}`];
	});

	return sections.length > 0 ? sections.join("\n\n") : "None";
}

function formatConversationHistory(messages: PlanConversationMessage[]): string {
	if (messages.length === 0) {
		return "None";
	}

	return messages
		.map(
			(message) =>
				`[${message.created_on}] ${message.from}: ${message.message}`
		)
		.join("\n");
}

function wrapTag(tagName: string, content: string): string {
	return `<${tagName}>\n${escapeTagContent(content)}\n</${tagName}>`;
}

function escapeTagContent(content: string): string {
	return content
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

function capitalize(value: string): string {
	return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
