import { Hono } from "hono";
import {
	createPlan,
	getPlanDocument,
	getPlanSection,
	listConversationHistory,
	listPlans,
	toHttpError,
	updatePlanDocument,
	updatePlanStatus
} from "../plan/plan.service.js";
import { runPlanSession } from "../session/plan-session.service.js";

export const planRoutes = new Hono();

function getRequiredParam(
	c: { req: { param: (name: string) => string | undefined } },
	name: "project_id" | "plan_id" | "section_id"
): string {
	const value = c.req.param(name);

	if (!value) {
		throw new Error(`Missing route parameter: ${name}`);
	}

	return value;
}

planRoutes.get("/", (c) => {
	try {
		return c.json(listPlans(getRequiredParam(c, "project_id")), 200);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 404 | 500);
	}
});

planRoutes.post("/", async (c) => {
	try {
		const body = await c.req.json();
		return c.json(createPlan(getRequiredParam(c, "project_id"), body), 201);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

planRoutes.get("/:plan_id/document", (c) => {
	try {
		return c.json(
			getPlanDocument(getRequiredParam(c, "project_id"), getRequiredParam(c, "plan_id")),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 404 | 500);
	}
});

planRoutes.get("/:plan_id/document/:section_id", (c) => {
	try {
		return c.json(
			getPlanSection(
				getRequiredParam(c, "project_id"),
				getRequiredParam(c, "plan_id"),
				getRequiredParam(c, "section_id")
			),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

planRoutes.patch("/:plan_id/status", async (c) => {
	try {
		const body = await c.req.json();
		return c.json(
			updatePlanStatus(getRequiredParam(c, "project_id"), getRequiredParam(c, "plan_id"), body),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

planRoutes.get("/:plan_id/conversation", (c) => {
	try {
		return c.json(
			listConversationHistory(
				getRequiredParam(c, "project_id"),
				getRequiredParam(c, "plan_id"),
				c.req.query("sort")
			),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

planRoutes.post("/:plan_id/session", async (c) => {
	try {
		const body = await c.req.json();
		return c.json(
			await runPlanSession(
				getRequiredParam(c, "project_id"),
				getRequiredParam(c, "plan_id"),
				body
			),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});

planRoutes.patch("/:plan_id/document", async (c) => {
	try {
		const body = await c.req.json();
		return c.json(
			updatePlanDocument(
				getRequiredParam(c, "project_id"),
				getRequiredParam(c, "plan_id"),
				body
			),
			200
		);
	} catch (error) {
		const httpError = toHttpError(error);
		return c.json({ error: httpError.message }, httpError.status as 400 | 404 | 500);
	}
});
