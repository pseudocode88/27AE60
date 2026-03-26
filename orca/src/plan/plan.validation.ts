import { PlanServiceError } from "./plan.errors.js";
import type {
	CreatePlanInput,
	PlanSectionKey,
	PlanStatus,
	UpdatePlanDocumentInput
} from "./plan.types.js";

const PLAN_STATUSES: PlanStatus[] = [
	"draft",
	"plan approved",
	"ready for dev",
	"in dev",
	"in review",
	"done",
	"on hold",
	"archived"
];
const PLAN_SECTION_KEYS: PlanSectionKey[] = [
	"goal",
	"scope",
	"features",
	"technical",
	"acceptance",
	"tickets",
	"assignee",
	"reviewer"
];

export function validateCreatePlanInput(input: Partial<CreatePlanInput>): CreatePlanInput {
	if (typeof input.name !== "string" || input.name.trim() === "") {
		throw new PlanServiceError(400, "Missing required field: name");
	}

	return {
		name: input.name.trim()
	};
}

export function parsePlanStatus(value: string): PlanStatus {
	if (PLAN_STATUSES.includes(value as PlanStatus)) {
		return value as PlanStatus;
	}

	throw new PlanServiceError(
		400,
		"status must be one of: 'draft', 'plan approved', 'ready for dev', 'in dev', 'in review', 'done', 'on hold', 'archived'"
	);
}

export function parsePlanSectionKey(value: string): PlanSectionKey {
	if (PLAN_SECTION_KEYS.includes(value as PlanSectionKey)) {
		return value as PlanSectionKey;
	}

	throw new PlanServiceError(
		400,
		"section_id must be one of: goal, scope, features, technical, acceptance, tickets, assignee, reviewer"
	);
}

export function parseSortOrder(value?: string): "ASC" | "DESC" {
	if (value === undefined || value === "") {
		return "ASC";
	}

	if (value === "asc") {
		return "ASC";
	}

	if (value === "desc") {
		return "DESC";
	}

	throw new PlanServiceError(400, "sort must be 'asc' or 'desc'");
}

export function validateUpdatePlanDocumentInput(
	input: Partial<UpdatePlanDocumentInput>
): UpdatePlanDocumentInput {
	const normalized: UpdatePlanDocumentInput = {};

	for (const key of PLAN_SECTION_KEYS) {
		const value = input[key];

		if (value !== undefined) {
			if (typeof value !== "string") {
				throw new PlanServiceError(400, `${key} must be a string`);
			}

			normalized[key] = value;
		}
	}

	if (input.supersedes !== undefined) {
		if (
			input.supersedes !== null &&
			(!Number.isInteger(input.supersedes) || (input.supersedes as number) <= 0)
		) {
			throw new PlanServiceError(400, "supersedes must be a positive integer or null");
		}

		normalized.supersedes = input.supersedes;
	}

	if (Object.keys(normalized).length === 0) {
		throw new PlanServiceError(
			400,
			"Provide at least one document field: goal, scope, features, technical, acceptance, tickets, assignee, reviewer, supersedes"
		);
	}

	return normalized;
}
