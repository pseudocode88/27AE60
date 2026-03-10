import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getConfig } from "../config.js";
import { withOrcaDb } from "../db.js";
import { briefer } from "./ticket.briefer.js";
import { withTicketDb } from "./ticket.db.js";
import { scribe } from "./ticket.scribe.js";
import type {
	CreateTicketInput,
	Ticket,
	TicketStatus,
	TicketSummaryItem,
	TicketType,
	UpdateTicketBlockedByInput,
	UpdateTicketStatusInput
} from "./ticket.types.js";

type TicketDbRow = {
	id: number;
	ticket_id: string;
	title: string;
	type: TicketType;
	body_path: string;
	blocked_by: string;
	status: TicketStatus;
	assignee: string | null;
	reviewer: string | null;
	created_on: string;
	modified_on: string;
	closed_on: string | null;
};

class TicketServiceError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

const ALLOWED_TICKET_TYPES: TicketType[] = ["feature", "issue", "chore"];
const ALLOWED_TICKET_STATUS: TicketStatus[] = ["todo", "in progress", "review", "done", "hold"];

function normalizeProjectId(projectId: string): string {
	return projectId.toUpperCase();
}

function parseBlockedBy(value: string): string[] {
	try {
		const parsed = JSON.parse(value);
		if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
			return [];
		}
		return parsed;
	} catch {
		return [];
	}
}

function toTicket(row: TicketDbRow): Ticket {
	return {
		id: row.id,
		ticket_id: row.ticket_id,
		title: row.title,
		type: row.type,
		body_path: row.body_path,
		blocked_by: parseBlockedBy(row.blocked_by),
		status: row.status,
		assignee: row.assignee,
		reviewer: row.reviewer,
		created_on: row.created_on,
		modified_on: row.modified_on,
		closed_on: row.closed_on
	};
}

function assertProjectExists(projectId: string): void {
	const exists = withOrcaDb((db) => {
		const row = db
			.prepare("SELECT 1 FROM project_index WHERE project_id = ? LIMIT 1")
			.get(normalizeProjectId(projectId));
		return Boolean(row);
	});

	if (!exists) {
		throw new TicketServiceError(404, "Project not found");
	}
}

function getProjectDir(projectId: string): string {
	return path.join(getConfig().dataDir, normalizeProjectId(projectId));
}

function getTicketByRef(projectId: string, ticketRef: string): TicketDbRow | undefined {
	return withTicketDb(normalizeProjectId(projectId), (db) => {
		if (/^\d+$/.test(ticketRef)) {
			return db
				.prepare(
					`
          SELECT id, ticket_id, title, type, body_path, blocked_by, status,
                 assignee, reviewer, created_on, modified_on, closed_on
          FROM ticket_index
          WHERE id = ?
          LIMIT 1
          `
				)
				.get(Number(ticketRef)) as TicketDbRow | undefined;
		}

		return db
			.prepare(
				`
        SELECT id, ticket_id, title, type, body_path, blocked_by, status,
               assignee, reviewer, created_on, modified_on, closed_on
        FROM ticket_index
        WHERE ticket_id = ?
        LIMIT 1
        `
			)
			.get(ticketRef) as TicketDbRow | undefined;
	});
}

function findMissingCreateFields(input: Partial<CreateTicketInput>): string[] {
	const missing: string[] = [];

	if (typeof input.title !== "string" || input.title.trim() === "") {
		missing.push("title");
	}
	if (typeof input.type !== "string" || !ALLOWED_TICKET_TYPES.includes(input.type as TicketType)) {
		missing.push("type");
	}
	if (typeof input.body !== "string" || input.body.trim() === "") {
		missing.push("body");
	}

	return missing;
}

function validateCreateInput(input: Partial<CreateTicketInput>): CreateTicketInput {
	const missing = findMissingCreateFields(input);
	if (missing.length > 0) {
		throw new TicketServiceError(400, `Missing required fields: ${missing.join(", ")}`);
	}

	const blockedBy = input.blocked_by ?? [];
	if (!Array.isArray(blockedBy) || blockedBy.some((value) => typeof value !== "string")) {
		throw new TicketServiceError(400, "blocked_by must be an array of ticket_id values");
	}

	return {
		title: input.title!.trim(),
		type: input.type as TicketType,
		body: input.body!,
		blocked_by: blockedBy
	};
}

function generateTicketId(projectId: string): string {
	for (let attempt = 0; attempt < 10; attempt += 1) {
		const candidate = randomUUID().replace(/-/g, "").slice(0, 8);
		const exists = withTicketDb(projectId, (db) => {
			const row = db.prepare("SELECT 1 FROM ticket_index WHERE ticket_id = ? LIMIT 1").get(candidate);
			return Boolean(row);
		});

		if (!exists) {
			return candidate;
		}
	}

	throw new TicketServiceError(409, "Could not generate a unique ticket_id. Try again.");
}

function validateDateInput(dateText: string, field: "from" | "to"): void {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
		throw new TicketServiceError(400, `${field} must use YYYY-MM-DD format`);
	}

	const parsed = new Date(dateText);
	if (Number.isNaN(parsed.getTime())) {
		throw new TicketServiceError(400, `${field} must be a valid date`);
	}
}

function cleanupBlockedBy(projectId: string, closedTicketId: string): void {
	const now = new Date().toISOString();

	withTicketDb(projectId, (db) => {
		const todoRows = db
			.prepare(
				`
        SELECT id, blocked_by
        FROM ticket_index
        WHERE status = 'todo'
        `
			)
			.all() as Array<{ id: number; blocked_by: string }>;

		const updateStmt = db.prepare(
			"UPDATE ticket_index SET blocked_by = ?, modified_on = ? WHERE id = ?"
		);

		for (const row of todoRows) {
			const blockedBy = parseBlockedBy(row.blocked_by);
			const next = blockedBy.filter((ticketId) => ticketId !== closedTicketId);

			if (next.length !== blockedBy.length) {
				updateStmt.run(JSON.stringify(next), now, row.id);
			}
		}
	});
}

function toSummaryItem(ticket: Ticket): TicketSummaryItem {
	return {
		ticket_id: ticket.ticket_id,
		title: ticket.title,
		body_path: ticket.body_path
	};
}

export async function createTicket(
	projectId: string,
	rawInput: Partial<CreateTicketInput>
): Promise<Ticket> {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);
	const input = validateCreateInput(rawInput);

	const projectDir = getProjectDir(normalizedProjectId);
	const ticketsDir = path.join(projectDir, "tickets");
	fs.mkdirSync(ticketsDir, { recursive: true });

	const ticketId = generateTicketId(normalizedProjectId);
	const now = new Date().toISOString();
	const bodyPath = path.join(ticketsDir, `${ticketId}.md`);

	const inserted = withTicketDb(normalizedProjectId, (db) => {
		const result = db
			.prepare(
				`
        INSERT INTO ticket_index (
          ticket_id, title, type, body_path, blocked_by, status, assignee, reviewer, created_on, modified_on, closed_on
        )
        VALUES (?, ?, ?, ?, ?, 'todo', NULL, NULL, ?, ?, NULL)
        `
			)
			.run(
				ticketId,
				input.title,
				input.type,
				bodyPath,
				JSON.stringify(input.blocked_by ?? []),
				now,
				now
			);

		return db
			.prepare(
				`
        SELECT id, ticket_id, title, type, body_path, blocked_by, status,
               assignee, reviewer, created_on, modified_on, closed_on
        FROM ticket_index
        WHERE id = ?
        LIMIT 1
        `
			)
			.get(result.lastInsertRowid) as TicketDbRow;
	});

	await scribe.createFile(projectDir, bodyPath, input.title, input.body);

	return toTicket(inserted);
}

export function listTickets(projectId: string, query: Record<string, string | undefined>): Ticket[] {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);

	const status = query.status;
	const from = query.from;
	const to = query.to;

	if (status !== undefined && !ALLOWED_TICKET_STATUS.includes(status as TicketStatus)) {
		throw new TicketServiceError(400, "Invalid status value");
	}
	if (from !== undefined) {
		validateDateInput(from, "from");
	}
	if (to !== undefined) {
		validateDateInput(to, "to");
	}

	return withTicketDb(normalizedProjectId, (db) => {
		const where: string[] = [];
		const params: Array<string> = [];

		if (status !== undefined) {
			where.push("status = ?");
			params.push(status);
		}
		if (from !== undefined) {
			where.push("date(created_on) >= date(?)");
			params.push(from);
		}
		if (to !== undefined) {
			where.push("date(created_on) <= date(?)");
			params.push(to);
		}

		const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
		const rows = db
			.prepare(
				`
        SELECT id, ticket_id, title, type, body_path, blocked_by, status,
               assignee, reviewer, created_on, modified_on, closed_on
        FROM ticket_index
        ${whereClause}
        ORDER BY id ASC
        `
			)
			.all(...params) as TicketDbRow[];

		return rows.map(toTicket);
	});
}

export function getTicket(projectId: string, ticketRef: string): Ticket {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);
	const ticket = getTicketByRef(normalizedProjectId, ticketRef);

	if (!ticket) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	return toTicket(ticket);
}

export function getTicketWithBody(projectId: string, ticketRef: string): Ticket & { body_content: string } {
	const ticket = getTicket(projectId, ticketRef);
	const bodyContent = fs.readFileSync(ticket.body_path, "utf8");
	return { ...ticket, body_content: bodyContent };
}

export async function getTicketSummary(projectId: string): Promise<string> {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);

	const todos = withTicketDb(normalizedProjectId, (db) => {
		const rows = db
			.prepare(
				`
        SELECT id, ticket_id, title, type, body_path, blocked_by, status,
               assignee, reviewer, created_on, modified_on, closed_on
        FROM ticket_index
        WHERE status = 'todo'
        ORDER BY id ASC
        `
			)
			.all() as TicketDbRow[];

		return rows.map((row) => toSummaryItem(toTicket(row)));
	});

	return briefer.generateBrief(normalizedProjectId, getProjectDir(normalizedProjectId), todos);
}

function validateStatusInput(input: Partial<UpdateTicketStatusInput>): TicketStatus {
	const status = input.status;
	if (typeof status !== "string" || !ALLOWED_TICKET_STATUS.includes(status as TicketStatus)) {
		throw new TicketServiceError(400, "Invalid status value");
	}
	return status as TicketStatus;
}

export async function updateTicketStatus(
	projectId: string,
	ticketRef: string,
	rawInput: Partial<UpdateTicketStatusInput>
): Promise<Ticket> {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);

	const status = validateStatusInput(rawInput);
	const existing = getTicketByRef(normalizedProjectId, ticketRef);

	if (!existing) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	const now = new Date().toISOString();
	withTicketDb(normalizedProjectId, (db) => {
		db.prepare(
			`
      UPDATE ticket_index
      SET status = ?, modified_on = ?, closed_on = CASE WHEN ? = 'done' THEN ? ELSE closed_on END
      WHERE id = ?
      `
		).run(status, now, status, now, existing.id);
	});

	if (status === "done") {
		cleanupBlockedBy(normalizedProjectId, existing.ticket_id);
	}

	await scribe.appendComment(
		getProjectDir(normalizedProjectId),
		existing.body_path,
		"System",
		`Status changed to ${status}`
	);

	const updated = getTicketByRef(normalizedProjectId, String(existing.id));
	if (!updated) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	return toTicket(updated);
}

function validateBlockedByInput(input: Partial<UpdateTicketBlockedByInput>): string[] {
	if (!Array.isArray(input.blocked_by) || input.blocked_by.some((value) => typeof value !== "string")) {
		throw new TicketServiceError(400, "blocked_by must be an array of ticket_id values");
	}
	return input.blocked_by;
}

function assertBlockedByRefsExist(projectId: string, blockedBy: string[]): void {
	if (blockedBy.length === 0) {
		return;
	}

	const placeholders = blockedBy.map(() => "?").join(", ");
	const count = withTicketDb(projectId, (db) => {
		const row = db
			.prepare(`SELECT COUNT(1) AS total FROM ticket_index WHERE ticket_id IN (${placeholders})`)
			.get(...blockedBy) as { total: number };
		return row.total;
	});

	if (count !== blockedBy.length) {
		throw new TicketServiceError(400, "One or more ticket_id values not found");
	}
}

export async function updateTicketBlockedBy(
	projectId: string,
	ticketRef: string,
	rawInput: Partial<UpdateTicketBlockedByInput>
): Promise<Ticket> {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);
	const blockedBy = validateBlockedByInput(rawInput);
	assertBlockedByRefsExist(normalizedProjectId, blockedBy);

	const existing = getTicketByRef(normalizedProjectId, ticketRef);
	if (!existing) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	const now = new Date().toISOString();
	withTicketDb(normalizedProjectId, (db) => {
		db.prepare("UPDATE ticket_index SET blocked_by = ?, modified_on = ? WHERE id = ?").run(
			JSON.stringify(blockedBy),
			now,
			existing.id
		);
	});

	await scribe.appendComment(
		getProjectDir(normalizedProjectId),
		existing.body_path,
		"System",
		`blocked_by updated to [${blockedBy.join(", ")}]`
	);

	const updated = getTicketByRef(normalizedProjectId, String(existing.id));
	if (!updated) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	return toTicket(updated);
}

export function deleteTicket(projectId: string, ticketRef: string): { success: true; message: string } {
	const normalizedProjectId = normalizeProjectId(projectId);
	assertProjectExists(normalizedProjectId);
	const existing = getTicketByRef(normalizedProjectId, ticketRef);

	if (!existing) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	cleanupBlockedBy(normalizedProjectId, existing.ticket_id);

	withTicketDb(normalizedProjectId, (db) => {
		db.prepare("DELETE FROM ticket_index WHERE id = ?").run(existing.id);
	});

	fs.rmSync(existing.body_path, { force: true });

	return { success: true, message: "Ticket deleted" };
}

export function toHttpError(error: unknown): { status: number; message: string } {
	if (error instanceof TicketServiceError) {
		return { status: error.status, message: error.message };
	}

	return { status: 500, message: "Internal server error" };
}
