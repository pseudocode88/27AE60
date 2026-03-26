import assert from "node:assert/strict";
import test from "node:test";
import { PlanServiceError } from "../../src/plan/plan.errors.js";
import {
	parsePlanSectionKey,
	parsePlanStatus,
	parseSortOrder,
	validateCreatePlanInput,
	validateUpdatePlanDocumentInput
} from "../../src/plan/plan.validation.js";

test("plan validation accepts valid create and update payloads", () => {
	assert.deepEqual(validateCreatePlanInput({ name: "  New Plan  " }), { name: "New Plan" });
	assert.equal(parsePlanStatus("draft"), "draft");
	assert.equal(parsePlanStatus("plan approved"), "plan approved");
	assert.equal(parsePlanStatus("ready for dev"), "ready for dev");
	assert.equal(parsePlanStatus("in dev"), "in dev");
	assert.equal(parsePlanStatus("in review"), "in review");
	assert.equal(parsePlanStatus("done"), "done");
	assert.equal(parsePlanStatus("on hold"), "on hold");
	assert.equal(parsePlanStatus("archived"), "archived");
	assert.equal(parsePlanSectionKey("technical"), "technical");
	assert.equal(parsePlanSectionKey("tickets"), "tickets");
	assert.equal(parseSortOrder(undefined), "ASC");
	assert.equal(parseSortOrder(""), "ASC");
	assert.equal(parseSortOrder("asc"), "ASC");
	assert.equal(parseSortOrder("desc"), "DESC");

	assert.deepEqual(
		validateUpdatePlanDocumentInput({
			goal: "Ship the change",
			technical: "Touch service and route layers",
			tickets: "### 1. Ticket",
			assignee: "dev-a",
			reviewer: "review-a",
			supersedes: null
		}),
		{
			goal: "Ship the change",
			technical: "Touch service and route layers",
			tickets: "### 1. Ticket",
			assignee: "dev-a",
			reviewer: "review-a",
			supersedes: null
		}
	);
});

test("plan validation rejects malformed values", () => {
	assert.throws(
		() => validateCreatePlanInput({ name: "   " }),
		(error: unknown) =>
			error instanceof PlanServiceError &&
			error.status === 400 &&
			error.message === "Missing required field: name"
	);
	assert.throws(() => parsePlanStatus("active"), /status must be one of:/);
	assert.throws(() => parsePlanSectionKey("overview"), /section_id must be one of/);
	assert.throws(() => parseSortOrder("latest"), /sort must be 'asc' or 'desc'/);
	assert.throws(
		() => validateUpdatePlanDocumentInput({ technical: 123 as unknown as string }),
		/technical must be a string/
	);
	assert.throws(
		() => validateUpdatePlanDocumentInput({ supersedes: 0 }),
		/supersedes must be a positive integer or null/
	);
	assert.throws(
		() => validateUpdatePlanDocumentInput({}),
		/Provide at least one document field/
	);
});
