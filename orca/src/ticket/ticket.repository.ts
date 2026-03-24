import { randomBytes } from "node:crypto";
import { withPlansDb } from "../plan/plan.db.js";
import { TicketServiceError } from "./ticket.errors.js";
import type {
	BatchCreateTicketItemInput,
	BatchCreateTicketsResult,
	CreateTicketInput,
	ListTicketsFilters,
	Ticket,
	TicketStatus,
	UpdateTicketInput
} from "./ticket.types.js";

type TicketRow = Omit<Ticket, "blocked_by"> & {
	blocked_by: string;
};

type CreateTicketRecord = {
	id: string;
	plan_id: string;
	project_id: string;
	title: string;
	description: string;
	story_type: Ticket["story_type"];
	priority: Ticket["priority"];
	acceptance_criteria: string;
	implementation_notes: string;
	blocked_by: string[];
	created_at: string;
	updated_at: string;
};

function parseBlockedBy(value: string): string[] {
	const parsed = JSON.parse(value) as unknown;

	if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== "string")) {
		throw new TicketServiceError(500, "Stored ticket blocked_by value is invalid");
	}

	return parsed;
}

function mapTicketRow(row: TicketRow | undefined): Ticket {
	if (!row) {
		throw new TicketServiceError(404, "Ticket not found");
	}

	return {
		...row,
		blocked_by: parseBlockedBy(row.blocked_by)
	};
}

function assertPlanExists(projectId: string, planId: string): void {
	withPlansDb(projectId, (db) => {
		const row = db
			.prepare("SELECT plan_id FROM plan_index WHERE plan_id = ? LIMIT 1")
			.get(planId);

		if (!row) {
			throw new TicketServiceError(404, "Plan not found");
		}
	});
}

function listTicketsInternal(projectId: string): Ticket[] {
	return withPlansDb(projectId, (db) =>
		(
			db
				.prepare(
					`
        SELECT id, plan_id, project_id, title, description, story_type, priority, status,
               acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
        FROM tickets
        ORDER BY created_at ASC, id ASC
        `
				)
				.all() as TicketRow[]
		).map((row) => mapTicketRow(row))
	);
}

function assertReferencedTicketsExist(
	projectId: string,
	blockedBy: string[],
	options: { excludeId?: string } = {}
): void {
	if (blockedBy.length === 0) {
		return;
	}

	const tickets = listTicketsInternal(projectId);
	const ids = new Set(tickets.map((ticket) => ticket.id));

	for (const blockedTicketId of blockedBy) {
		if (blockedTicketId === options.excludeId) {
			throw new TicketServiceError(400, "blocked_by cannot include the ticket itself");
		}

		if (!ids.has(blockedTicketId)) {
			throw new TicketServiceError(404, `Blocked ticket not found: ${blockedTicketId}`);
		}
	}
}

function generateTicketId(projectId: string): string {
	return withPlansDb(projectId, (db) => {
		for (let attempt = 0; attempt < 10; attempt += 1) {
			const candidate = randomBytes(4).toString("hex");
			const row = db.prepare("SELECT 1 FROM tickets WHERE id = ? LIMIT 1").get(candidate);

			if (!row) {
				return candidate;
			}
		}

		throw new TicketServiceError(500, "Could not generate a unique ticket id");
	});
}

function insertTicketRecord(projectId: string, record: CreateTicketRecord): Ticket {
	return withPlansDb(projectId, (db) => {
		db.prepare(
			`
      INSERT INTO tickets (
        id, plan_id, project_id, title, description, story_type, priority, status,
        acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?)
      `
		).run(
			record.id,
			record.plan_id,
			record.project_id,
			record.title,
			record.description,
			record.story_type,
			record.priority,
			record.acceptance_criteria,
			record.implementation_notes,
			JSON.stringify(record.blocked_by),
			record.created_at,
			record.updated_at
		);

		return mapTicketRow(
			db
				.prepare(
					`
          SELECT id, plan_id, project_id, title, description, story_type, priority, status,
                 acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
          FROM tickets
          WHERE id = ?
          LIMIT 1
          `
				)
				.get(record.id) as TicketRow | undefined
		);
	});
}

export function createTicket(projectId: string, input: CreateTicketInput, createdAt: string): Ticket {
	assertPlanExists(projectId, input.plan_id);
	assertReferencedTicketsExist(projectId, input.blocked_by);

	const ticketId = generateTicketId(projectId);

	return insertTicketRecord(projectId, {
		id: ticketId,
		plan_id: input.plan_id,
		project_id: input.project_id,
		title: input.title,
		description: input.description,
		story_type: input.story_type,
		priority: input.priority,
		acceptance_criteria: input.acceptance_criteria,
		implementation_notes: input.implementation_notes,
		blocked_by: input.blocked_by,
		created_at: createdAt,
		updated_at: createdAt
	});
}

export function createTicketsBatch(
	projectId: string,
	input: { plan_id: string; project_id: string; tickets: BatchCreateTicketItemInput[] },
	createdAt: string
): BatchCreateTicketsResult {
	assertPlanExists(projectId, input.plan_id);

	return withPlansDb(projectId, (db) => {
		const insertStatement = db.prepare(
			`
      INSERT INTO tickets (
        id, plan_id, project_id, title, description, story_type, priority, status,
        acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'todo', ?, ?, '[]', ?, ?)
      `
		);
		const updateDependenciesStatement = db.prepare(
			"UPDATE tickets SET blocked_by = ?, updated_at = ? WHERE id = ?"
		);

		const tx = db.transaction(() => {
			const created = input.tickets.map((ticket) => {
				let ticketId = randomBytes(4).toString("hex");

				while (db.prepare("SELECT 1 FROM tickets WHERE id = ? LIMIT 1").get(ticketId)) {
					ticketId = randomBytes(4).toString("hex");
				}

				insertStatement.run(
					ticketId,
					input.plan_id,
					input.project_id,
					ticket.title,
					ticket.description,
					ticket.story_type,
					ticket.priority,
					ticket.acceptance_criteria,
					ticket.implementation_notes,
					createdAt,
					createdAt
				);

				return {
					id: ticketId,
					title: ticket.title,
					blocked_by_titles: ticket.blocked_by_titles
				};
			});

			const titleToId = new Map(created.map((ticket) => [ticket.title, ticket.id]));
			const unmatched = new Set<string>();
			const dependencyGraph: Record<string, string[]> = {};

			for (const ticket of created) {
				const resolvedDependencies = ticket.blocked_by_titles.map((title) => {
					const resolvedId = titleToId.get(title);

					if (!resolvedId) {
						unmatched.add(title);
						return "";
					}

					return resolvedId;
				});

				if (unmatched.size > 0) {
					throw new TicketServiceError(422, "unresolved_blocked_by_titles", {
						error: "unresolved_blocked_by_titles",
						unmatched: Array.from(unmatched)
					});
				}

				dependencyGraph[ticket.id] = resolvedDependencies;
				updateDependenciesStatement.run(
					JSON.stringify(resolvedDependencies),
					createdAt,
					ticket.id
				);
			}

			return {
				ticket_ids: created.map((ticket) => ticket.id),
				dependency_graph: dependencyGraph
			};
		});

		return tx();
	});
}

export function getTicket(projectId: string, ticketId: string): Ticket {
	return withPlansDb(projectId, (db) =>
		mapTicketRow(
			db
				.prepare(
					`
        SELECT id, plan_id, project_id, title, description, story_type, priority, status,
               acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
        FROM tickets
        WHERE id = ?
        LIMIT 1
        `
				)
				.get(ticketId) as TicketRow | undefined
		)
	);
}

export function listTickets(projectId: string, filters: ListTicketsFilters): { tickets: Ticket[]; total: number } {
	return withPlansDb(projectId, (db) => {
		const clauses = ["project_id = ?"];
		const params: Array<string> = [projectId];

		if (filters.plan_id) {
			clauses.push("plan_id = ?");
			params.push(filters.plan_id);
		}

		if (filters.status) {
			clauses.push("status = ?");
			params.push(filters.status);
		}

		const query = `
      SELECT id, plan_id, project_id, title, description, story_type, priority, status,
             acceptance_criteria, implementation_notes, blocked_by, created_at, updated_at
      FROM tickets
      WHERE ${clauses.join(" AND ")}
      ORDER BY created_at ASC, id ASC
    `;

		const rows = db.prepare(query).all(...params) as TicketRow[];
		const tickets = rows.map((row) => mapTicketRow(row));

		return {
			tickets,
			total: tickets.length
		};
	});
}

export function updateTicket(
	projectId: string,
	ticketId: string,
	input: UpdateTicketInput,
	updatedAt: string
): Ticket {
	const existing = getTicket(projectId, ticketId);

	if (input.blocked_by) {
		assertReferencedTicketsExist(projectId, input.blocked_by, { excludeId: ticketId });
	}

	const nextTicket: Ticket = {
		...existing,
		...input,
		blocked_by: input.blocked_by ?? existing.blocked_by,
		updated_at: updatedAt
	};

	return withPlansDb(projectId, (db) => {
		db.prepare(
			`
      UPDATE tickets
      SET title = ?, description = ?, story_type = ?, priority = ?, acceptance_criteria = ?,
          implementation_notes = ?, blocked_by = ?, updated_at = ?
      WHERE id = ?
      `
		).run(
			nextTicket.title,
			nextTicket.description,
			nextTicket.story_type,
			nextTicket.priority,
			nextTicket.acceptance_criteria,
			nextTicket.implementation_notes,
			JSON.stringify(nextTicket.blocked_by),
			nextTicket.updated_at,
			ticketId
		);

		return getTicket(projectId, ticketId);
	});
}

function getAllowedTransitions(from: TicketStatus): TicketStatus[] {
	if (from === "todo") {
		return ["in-progress"];
	}

	if (from === "in-progress") {
		return ["review"];
	}

	if (from === "review") {
		return ["done", "in-progress"];
	}

	return [];
}

export function updateTicketStatus(
	projectId: string,
	ticketId: string,
	status: TicketStatus,
	updatedAt: string
): Ticket {
	const existing = getTicket(projectId, ticketId);
	const allowed = getAllowedTransitions(existing.status);

	if (!allowed.includes(status)) {
		throw new TicketServiceError(422, "invalid_transition", {
			error: "invalid_transition",
			from: existing.status,
			to: status,
			allowed
		});
	}

	if (status === "in-progress") {
		const blockedTickets = existing.blocked_by.map((blockedTicketId) =>
			getTicket(projectId, blockedTicketId)
		);
		const incomplete = blockedTickets.filter((ticket) => ticket.status !== "done");

		if (incomplete.length > 0) {
			throw new TicketServiceError(422, "blocked_by_incomplete", {
				error: "blocked_by_incomplete",
				blocked_by: incomplete.map((ticket) => ({
					id: ticket.id,
					status: ticket.status
				}))
			});
		}
	}

	return withPlansDb(projectId, (db) => {
		db.prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?").run(
			status,
			updatedAt,
			ticketId
		);
		return getTicket(projectId, ticketId);
	});
}

export function deleteTicket(projectId: string, ticketId: string): { status: "ok"; deleted_id: string } {
	getTicket(projectId, ticketId);

	const dependents = listTicketsInternal(projectId)
		.filter((ticket) => ticket.blocked_by.includes(ticketId))
		.map((ticket) => ticket.id);

	if (dependents.length > 0) {
		throw new TicketServiceError(409, "has_dependents", {
			error: "has_dependents",
			depended_on_by: dependents
		});
	}

	return withPlansDb(projectId, (db) => {
		db.prepare("DELETE FROM tickets WHERE id = ?").run(ticketId);
		return { status: "ok", deleted_id: ticketId };
	});
}
