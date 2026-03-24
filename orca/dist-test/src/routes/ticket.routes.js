import { Hono } from "hono";
import { createTicket, createTicketsBatch, deleteTicket, getTicket, listTickets, toHttpError, updateTicket, updateTicketStatus } from "../ticket/ticket.service.js";
export const ticketRoutes = new Hono();
function getRequiredParam(c, name) {
    const value = c.req.param(name);
    if (!value) {
        throw new Error(`Missing route parameter: ${name}`);
    }
    return value;
}
function buildErrorBody(error) {
    const httpError = toHttpError(error);
    if (httpError.details) {
        return httpError.details;
    }
    return { error: httpError.message };
}
ticketRoutes.get("/", (c) => {
    try {
        return c.json(listTickets(getRequiredParam(c, "project_id"), {
            plan_id: c.req.query("plan_id"),
            project_id: c.req.query("project_id"),
            status: c.req.query("status")
        }), 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json();
        return c.json(createTicket(getRequiredParam(c, "project_id"), body), 201);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.post("/batch", async (c) => {
    try {
        const body = await c.req.json();
        return c.json(createTicketsBatch(getRequiredParam(c, "project_id"), body), 201);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.get("/:ticket_id", (c) => {
    try {
        return c.json(getTicket(getRequiredParam(c, "project_id"), getRequiredParam(c, "ticket_id")), 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.patch("/:ticket_id", async (c) => {
    try {
        const body = await c.req.json();
        return c.json(updateTicket(getRequiredParam(c, "project_id"), getRequiredParam(c, "ticket_id"), body), 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.patch("/:ticket_id/status", async (c) => {
    try {
        const body = await c.req.json();
        return c.json(updateTicketStatus(getRequiredParam(c, "project_id"), getRequiredParam(c, "ticket_id"), body), 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
ticketRoutes.delete("/:ticket_id", (c) => {
    try {
        return c.json(deleteTicket(getRequiredParam(c, "project_id"), getRequiredParam(c, "ticket_id")), 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json(buildErrorBody(error), httpError.status);
    }
});
