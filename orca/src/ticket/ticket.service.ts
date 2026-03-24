import { ensureProjectDataDirectory } from "../project/project.filesystem.js";
import { ensureProjectExists } from "../project/project.repository.js";
import {
	createTicket as createTicketRow,
	createTicketsBatch as createTicketsBatchRow,
	deleteTicket as deleteTicketRow,
	getTicket as getTicketRow,
	listTickets as listTicketsRows,
	updateTicket as updateTicketRow,
	updateTicketStatus as updateTicketStatusRow
} from "./ticket.repository.js";
import { toHttpError } from "./ticket.errors.js";
import type {
	BatchCreateTicketsInput,
	BatchCreateTicketsResult,
	CreateTicketInput,
	Ticket,
	UpdateTicketInput
} from "./ticket.types.js";
import {
	parseTicketStatus,
	validateBatchCreateTicketsInput,
	validateCreateTicketInput,
	validateListTicketsFilters,
	validateUpdateTicketInput
} from "./ticket.validation.js";

export { toHttpError } from "./ticket.errors.js";

function normalizeProjectId(projectId: string): string {
	return projectId.toUpperCase();
}

function ensureTicketProjectContext(projectId: string): string {
	const normalizedProjectId = normalizeProjectId(projectId);
	ensureProjectExists(normalizedProjectId);
	ensureProjectDataDirectory(normalizedProjectId);
	return normalizedProjectId;
}

function assertProjectMatchesRoute(routeProjectId: string, bodyProjectId?: string): string {
	if (bodyProjectId && bodyProjectId.toUpperCase() !== routeProjectId) {
		throw new Error("project_id must match the route project_id");
	}

	return routeProjectId;
}

export function createTicket(projectId: string, rawInput: Partial<CreateTicketInput>): Ticket {
	const normalizedProjectId = ensureTicketProjectContext(projectId);
	const input = validateCreateTicketInput({
		...rawInput,
		project_id: assertProjectMatchesRoute(normalizedProjectId, rawInput.project_id),
		plan_id: rawInput.plan_id?.toUpperCase()
	});

	return createTicketRow(normalizedProjectId, input, new Date().toISOString());
}

export function createTicketsBatch(
	projectId: string,
	rawInput: Partial<BatchCreateTicketsInput>
): BatchCreateTicketsResult {
	const normalizedProjectId = ensureTicketProjectContext(projectId);
	const input = validateBatchCreateTicketsInput({
		...rawInput,
		project_id: assertProjectMatchesRoute(normalizedProjectId, rawInput.project_id),
		plan_id: rawInput.plan_id?.toUpperCase()
	});

	return createTicketsBatchRow(normalizedProjectId, input, new Date().toISOString());
}

export function getTicket(projectId: string, ticketId: string): Ticket {
	return getTicketRow(ensureTicketProjectContext(projectId), ticketId);
}

export function listTickets(projectId: string, rawFilters: {
	plan_id?: string;
	project_id?: string;
	status?: string;
}): { tickets: Ticket[]; total: number } {
	const normalizedProjectId = ensureTicketProjectContext(projectId);
	const filters = validateListTicketsFilters({
		...rawFilters,
		project_id: rawFilters.project_id?.toUpperCase() ?? normalizedProjectId
	});

	if (filters.project_id !== normalizedProjectId) {
		throw new Error("project_id must match the route project_id");
	}

	return listTicketsRows(normalizedProjectId, filters);
}

export function updateTicket(
	projectId: string,
	ticketId: string,
	rawInput: Record<string, unknown>
): Ticket {
	const normalizedProjectId = ensureTicketProjectContext(projectId);
	return updateTicketRow(
		normalizedProjectId,
		ticketId,
		validateUpdateTicketInput(rawInput),
		new Date().toISOString()
	);
}

export function updateTicketStatus(
	projectId: string,
	ticketId: string,
	rawInput: { status?: string }
): Ticket {
	const normalizedProjectId = ensureTicketProjectContext(projectId);
	return updateTicketStatusRow(
		normalizedProjectId,
		ticketId,
		parseTicketStatus(rawInput.status ?? ""),
		new Date().toISOString()
	);
}

export function deleteTicket(projectId: string, ticketId: string): { status: "ok"; deleted_id: string } {
	return deleteTicketRow(ensureTicketProjectContext(projectId), ticketId);
}
