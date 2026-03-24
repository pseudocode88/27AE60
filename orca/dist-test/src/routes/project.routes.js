import { Hono } from "hono";
import { planRoutes } from "./plan.routes.js";
import { ticketRoutes } from "./ticket.routes.js";
import { createProject, deleteProjectByProjectId, getProjectByProjectId, listProjects, toHttpError } from "../project/project.service.js";
export const projectRoutes = new Hono();
projectRoutes.route("/:project_id/plans", planRoutes);
projectRoutes.route("/:project_id/tickets", ticketRoutes);
projectRoutes.get("/", (c) => {
    try {
        const status = c.req.query("status");
        const projects = listProjects(status);
        return c.json(projects, 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json({ error: httpError.message }, httpError.status);
    }
});
projectRoutes.post("/", async (c) => {
    try {
        const body = await c.req.json();
        const project = createProject(body);
        return c.json(project, 201);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json({ error: httpError.message }, httpError.status);
    }
});
projectRoutes.get("/:project_id", (c) => {
    try {
        const project = getProjectByProjectId(c.req.param("project_id"));
        return c.json(project, 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json({ error: httpError.message }, httpError.status);
    }
});
projectRoutes.delete("/:project_id", (c) => {
    try {
        const result = deleteProjectByProjectId(c.req.param("project_id"));
        return c.json(result, 200);
    }
    catch (error) {
        const httpError = toHttpError(error);
        return c.json({ error: httpError.message }, httpError.status);
    }
});
