import { PlanServiceError } from "./plan.errors.js";
const PLAN_STATUSES = ["draft", "plan approved", "ready for dev"];
const PLAN_SECTION_KEYS = [
    "goal",
    "scope",
    "features",
    "technical",
    "acceptance"
];
export function validateCreatePlanInput(input) {
    if (typeof input.name !== "string" || input.name.trim() === "") {
        throw new PlanServiceError(400, "Missing required field: name");
    }
    return {
        name: input.name.trim()
    };
}
export function parsePlanStatus(value) {
    if (PLAN_STATUSES.includes(value)) {
        return value;
    }
    throw new PlanServiceError(400, "status must be 'draft', 'plan approved', or 'ready for dev'");
}
export function parsePlanSectionKey(value) {
    if (PLAN_SECTION_KEYS.includes(value)) {
        return value;
    }
    throw new PlanServiceError(400, "section_id must be one of: goal, scope, features, technical, acceptance");
}
export function parseSortOrder(value) {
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
export function validateUpdatePlanDocumentInput(input) {
    const normalized = {};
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
        if (input.supersedes !== null &&
            (!Number.isInteger(input.supersedes) || input.supersedes <= 0)) {
            throw new PlanServiceError(400, "supersedes must be a positive integer or null");
        }
        normalized.supersedes = input.supersedes;
    }
    if (Object.keys(normalized).length === 0) {
        throw new PlanServiceError(400, "Provide at least one document field: goal, scope, features, technical, acceptance, supersedes");
    }
    return normalized;
}
