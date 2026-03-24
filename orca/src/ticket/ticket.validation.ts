import { TicketServiceError } from "./ticket.errors.js";
import type {
	BatchCreateTicketItemInput,
	BatchCreateTicketsInput,
	CreateTicketInput,
	ListTicketsFilters,
	TicketPriority,
	TicketStatus,
	TicketStoryType,
	UpdateTicketInput
} from "./ticket.types.js";

const TICKET_STORY_TYPES: TicketStoryType[] = [
	"user_story",
	"technical_story",
	"design_story"
];
const TICKET_PRIORITIES: TicketPriority[] = ["low", "medium", "high"];
const TICKET_STATUSES: TicketStatus[] = ["todo", "in-progress", "review", "done"];

function requireTrimmedString(value: unknown, fieldName: string): string {
	if (typeof value !== "string" || value.trim() === "") {
		throw new TicketServiceError(400, `Missing required field: ${fieldName}`);
	}

	return value.trim();
}

function normalizeStringArray(value: unknown, fieldName: string): string[] {
	if (!Array.isArray(value)) {
		throw new TicketServiceError(400, `${fieldName} must be an array of strings`);
	}

	return value.map((entry) => {
		if (typeof entry !== "string" || entry.trim() === "") {
			throw new TicketServiceError(400, `${fieldName} must be an array of strings`);
		}

		return entry.trim();
	});
}

export function parseTicketStoryType(value: unknown): TicketStoryType {
	if (TICKET_STORY_TYPES.includes(value as TicketStoryType)) {
		return value as TicketStoryType;
	}

	throw new TicketServiceError(
		400,
		"story_type must be 'user_story', 'technical_story', or 'design_story'"
	);
}

export function parseTicketPriority(value: unknown): TicketPriority {
	if (TICKET_PRIORITIES.includes(value as TicketPriority)) {
		return value as TicketPriority;
	}

	throw new TicketServiceError(400, "priority must be 'low', 'medium', or 'high'");
}

export function parseTicketStatus(value: unknown): TicketStatus {
	if (TICKET_STATUSES.includes(value as TicketStatus)) {
		return value as TicketStatus;
	}

	throw new TicketServiceError(
		400,
		"status must be 'todo', 'in-progress', 'review', or 'done'"
	);
}

export function validateCreateTicketInput(input: Partial<CreateTicketInput>): CreateTicketInput {
	return {
		plan_id: requireTrimmedString(input.plan_id, "plan_id").toUpperCase(),
		project_id: requireTrimmedString(input.project_id, "project_id").toUpperCase(),
		title: requireTrimmedString(input.title, "title"),
		description: requireTrimmedString(input.description, "description"),
		story_type: parseTicketStoryType(input.story_type),
		priority: parseTicketPriority(input.priority),
		acceptance_criteria: requireTrimmedString(input.acceptance_criteria, "acceptance_criteria"),
		implementation_notes: requireTrimmedString(input.implementation_notes, "implementation_notes"),
		blocked_by: input.blocked_by === undefined ? [] : normalizeStringArray(input.blocked_by, "blocked_by")
	};
}

function validateBatchCreateTicketItem(
	input: Partial<BatchCreateTicketItemInput>
): BatchCreateTicketItemInput {
	return {
		title: requireTrimmedString(input.title, "title"),
		description: requireTrimmedString(input.description, "description"),
		story_type: parseTicketStoryType(input.story_type),
		priority: parseTicketPriority(input.priority),
		acceptance_criteria: requireTrimmedString(input.acceptance_criteria, "acceptance_criteria"),
		implementation_notes: requireTrimmedString(input.implementation_notes, "implementation_notes"),
		blocked_by_titles:
			input.blocked_by_titles === undefined
				? []
				: normalizeStringArray(input.blocked_by_titles, "blocked_by_titles")
	};
}

export function validateBatchCreateTicketsInput(
	input: Partial<BatchCreateTicketsInput>
): BatchCreateTicketsInput {
	if (!Array.isArray(input.tickets) || input.tickets.length === 0) {
		throw new TicketServiceError(400, "tickets must be a non-empty array");
	}

	return {
		plan_id: requireTrimmedString(input.plan_id, "plan_id").toUpperCase(),
		project_id: requireTrimmedString(input.project_id, "project_id").toUpperCase(),
		tickets: input.tickets.map((ticket) => validateBatchCreateTicketItem(ticket))
	};
}

export function validateListTicketsFilters(input: {
	plan_id?: string;
	project_id?: string;
	status?: string;
}): ListTicketsFilters {
	const filters: ListTicketsFilters = {};

	if (input.plan_id !== undefined && input.plan_id !== "") {
		if (typeof input.plan_id !== "string") {
			throw new TicketServiceError(400, "plan_id must be a string");
		}

		filters.plan_id = input.plan_id.trim().toUpperCase();
	}

	if (input.project_id !== undefined && input.project_id !== "") {
		if (typeof input.project_id !== "string") {
			throw new TicketServiceError(400, "project_id must be a string");
		}

		filters.project_id = input.project_id.trim().toUpperCase();
	}

	if (input.status !== undefined) {
		if (typeof input.status !== "string" || input.status.trim() === "") {
			throw new TicketServiceError(400, "status must be 'todo', 'in-progress', 'review', or 'done'");
		}

		filters.status = parseTicketStatus(input.status);
	}

	if (!filters.plan_id && !filters.project_id) {
		throw new TicketServiceError(400, "At least one of plan_id or project_id is required");
	}

	return filters;
}

export function validateUpdateTicketInput(input: Record<string, unknown>): UpdateTicketInput {
	for (const forbiddenField of ["status", "plan_id", "project_id"]) {
		if (forbiddenField in input) {
			throw new TicketServiceError(400, `${forbiddenField} is not updatable via this endpoint`);
		}
	}

	const normalized: UpdateTicketInput = {};

	if ("title" in input) {
		normalized.title = requireTrimmedString(input.title, "title");
	}

	if ("description" in input) {
		normalized.description = requireTrimmedString(input.description, "description");
	}

	if ("story_type" in input) {
		normalized.story_type = parseTicketStoryType(input.story_type);
	}

	if ("priority" in input) {
		normalized.priority = parseTicketPriority(input.priority);
	}

	if ("acceptance_criteria" in input) {
		normalized.acceptance_criteria = requireTrimmedString(
			input.acceptance_criteria,
			"acceptance_criteria"
		);
	}

	if ("implementation_notes" in input) {
		normalized.implementation_notes = requireTrimmedString(
			input.implementation_notes,
			"implementation_notes"
		);
	}

	if ("blocked_by" in input) {
		normalized.blocked_by = normalizeStringArray(input.blocked_by, "blocked_by");
	}

	if (Object.keys(normalized).length === 0) {
		throw new TicketServiceError(
			400,
			"Provide at least one writable field: title, description, story_type, priority, acceptance_criteria, implementation_notes, blocked_by"
		);
	}

	return normalized;
}
