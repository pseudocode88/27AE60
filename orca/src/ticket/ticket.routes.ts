import { Hono } from "hono";
import {
	createTicket,
	deleteTicket,
	getTicket,
	getTicketSummary,
	getTicketWithBody,
	listTickets,
	toHttpError,
	updateTicketBlockedBy,
	updateTicketStatus
} from "./ticket.service.js";

export const ticketRoutes = new Hono();

function requireParam(value: string | undefined, name: string): string {
	if (!value) {
		throw new Error(`Missing route param: ${name}`);
	}

	return value;
}

ticketRoutes.get("/", (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const tickets = listTickets(projectId, {
			status: c.req.query("status"),
			from: c.req.query("from"),
			to: c.req.query("to")
		});
		return c.json(tickets, 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

ticketRoutes.get("/summary", async (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const markdown = await getTicketSummary(projectId);
		return c.body(markdown, 200, { "content-type": "text/markdown; charset=utf-8" });
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 404 | 500);
	}
});

ticketRoutes.post("/", async (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const body = await c.req.json();
		const ticket = await createTicket(projectId, body);
		return c.json(ticket, 201);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 409 | 500);
	}
});

ticketRoutes.get("/:ticket_ref", (c) => {
	try {
		const include = c.req.query("include");
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const ticketRef = requireParam(c.req.param("ticket_ref"), "ticket_ref");

		if (include === "body") {
			return c.json(getTicketWithBody(projectId, ticketRef), 200);
		}

		return c.json(getTicket(projectId, ticketRef), 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 404 | 500);
	}
});

ticketRoutes.patch("/:ticket_ref/status", async (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const ticketRef = requireParam(c.req.param("ticket_ref"), "ticket_ref");
		const body = await c.req.json();
		const ticket = await updateTicketStatus(projectId, ticketRef, body);
		return c.json(ticket, 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

ticketRoutes.patch("/:ticket_ref/blocked-by", async (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const ticketRef = requireParam(c.req.param("ticket_ref"), "ticket_ref");
		const body = await c.req.json();
		const ticket = await updateTicketBlockedBy(projectId, ticketRef, body);
		return c.json(ticket, 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

ticketRoutes.delete("/:ticket_ref", (c) => {
	try {
		const projectId = requireParam(c.req.param("project_id"), "project_id");
		const ticketRef = requireParam(c.req.param("ticket_ref"), "ticket_ref");
		return c.json(deleteTicket(projectId, ticketRef), 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 404 | 500);
	}
});
