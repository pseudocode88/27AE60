import { ensureProjectDataDirectory } from "../project/project.filesystem.js";
import { ensureProjectExists } from "../project/project.repository.js";
import { toHttpError } from "./plan.errors.js";
import {
	getPlanDocument as getPlanDocumentRow,
	getPlanSection as getPlanSectionRow,
	insertConversationMessage as insertConversationMessageRow,
	insertPlan,
	listConversationHistory as listConversationHistoryRows,
	listPlans as listPlanRows,
	updatePlanDocument as updatePlanDocumentRow,
	updatePlanStatus as updatePlanStatusRow
} from "./plan.repository.js";
import type {
	CreatePlanInput,
	PlanConversationMessage,
	PlanDocument,
	PlanIndexRow,
	PlanSectionKey,
	UpdatePlanDocumentInput
} from "./plan.types.js";
import {
	parsePlanSectionKey,
	parsePlanStatus,
	parseSortOrder,
	validateCreatePlanInput,
	validateUpdatePlanDocumentInput
} from "./plan.validation.js";

export { toHttpError } from "./plan.errors.js";

function normalizeProjectId(projectId: string): string {
	return projectId.toUpperCase();
}

function ensurePlanProjectContext(projectId: string): string {
	const normalizedProjectId = normalizeProjectId(projectId);
	ensureProjectExists(normalizedProjectId);
	ensureProjectDataDirectory(normalizedProjectId);
	return normalizedProjectId;
}

export function createPlan(
	projectId: string,
	rawInput: Partial<CreatePlanInput>
): PlanIndexRow {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	const input = validateCreatePlanInput(rawInput);
	return insertPlan(normalizedProjectId, {
		name: input.name,
		createdOn: new Date().toISOString()
	});
}

export function listPlans(projectId: string): PlanIndexRow[] {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	return listPlanRows(normalizedProjectId);
}

export function getPlanDocument(projectId: string, publicPlanId: string): PlanDocument {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	return getPlanDocumentRow(normalizedProjectId, publicPlanId.toUpperCase());
}

export function getPlanSection(
	projectId: string,
	publicPlanId: string,
	sectionId: string
): { plan_id: string; section_id: PlanSectionKey; content: string } {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	return getPlanSectionRow(
		normalizedProjectId,
		publicPlanId.toUpperCase(),
		parsePlanSectionKey(sectionId)
	);
}

export function updatePlanStatus(
	projectId: string,
	publicPlanId: string,
	rawInput: { status?: string }
): PlanIndexRow {
	const normalizedProjectId = ensurePlanProjectContext(projectId);

	return updatePlanStatusRow(
		normalizedProjectId,
		publicPlanId.toUpperCase(),
		parsePlanStatus(rawInput.status ?? ""),
		new Date().toISOString()
	);
}

export function listConversationHistory(
	projectId: string,
	publicPlanId: string,
	sort?: string
): PlanConversationMessage[] {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	return listConversationHistoryRows(
		normalizedProjectId,
		publicPlanId.toUpperCase(),
		parseSortOrder(sort)
	);
}

export function addConversationMessage(
	projectId: string,
	publicPlanId: string,
	rawInput: {
		message?: string;
		from?: PlanConversationMessage["from"];
		created_on?: string;
	}
): PlanConversationMessage {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	const message = rawInput.message?.trim();

	if (!message) {
		throw new Error("Missing required field: message");
	}

	if (!rawInput.from) {
		throw new Error("Missing required field: from");
	}

	return insertConversationMessageRow(normalizedProjectId, publicPlanId.toUpperCase(), {
		message,
		from: rawInput.from,
		createdOn: rawInput.created_on ?? new Date().toISOString()
	});
}

export function updatePlanDocument(
	projectId: string,
	publicPlanId: string,
	rawInput: Partial<UpdatePlanDocumentInput>
): PlanDocument {
	const normalizedProjectId = ensurePlanProjectContext(projectId);
	return updatePlanDocumentRow(
		normalizedProjectId,
		publicPlanId.toUpperCase(),
		validateUpdatePlanDocumentInput(rawInput),
		new Date().toISOString()
	);
}
