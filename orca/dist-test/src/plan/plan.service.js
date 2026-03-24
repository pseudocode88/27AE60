import { ensureProjectDataDirectory } from "../project/project.filesystem.js";
import { ensureProjectExists } from "../project/project.repository.js";
import { getPlanDocument as getPlanDocumentRow, getPlanSection as getPlanSectionRow, insertConversationMessage as insertConversationMessageRow, insertPlan, listConversationHistory as listConversationHistoryRows, listPlans as listPlanRows, updatePlanDocument as updatePlanDocumentRow, updatePlanStatus as updatePlanStatusRow } from "./plan.repository.js";
import { parsePlanSectionKey, parsePlanStatus, parseSortOrder, validateCreatePlanInput, validateUpdatePlanDocumentInput } from "./plan.validation.js";
export { toHttpError } from "./plan.errors.js";
function normalizeProjectId(projectId) {
    return projectId.toUpperCase();
}
function ensurePlanProjectContext(projectId) {
    const normalizedProjectId = normalizeProjectId(projectId);
    ensureProjectExists(normalizedProjectId);
    ensureProjectDataDirectory(normalizedProjectId);
    return normalizedProjectId;
}
export function createPlan(projectId, rawInput) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    const input = validateCreatePlanInput(rawInput);
    return insertPlan(normalizedProjectId, {
        name: input.name,
        createdOn: new Date().toISOString()
    });
}
export function listPlans(projectId) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return listPlanRows(normalizedProjectId);
}
export function getPlanDocument(projectId, publicPlanId) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return getPlanDocumentRow(normalizedProjectId, publicPlanId.toUpperCase());
}
export function getPlanSection(projectId, publicPlanId, sectionId) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return getPlanSectionRow(normalizedProjectId, publicPlanId.toUpperCase(), parsePlanSectionKey(sectionId));
}
export function updatePlanStatus(projectId, publicPlanId, rawInput) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return updatePlanStatusRow(normalizedProjectId, publicPlanId.toUpperCase(), parsePlanStatus(rawInput.status ?? ""), new Date().toISOString());
}
export function listConversationHistory(projectId, publicPlanId, sort) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return listConversationHistoryRows(normalizedProjectId, publicPlanId.toUpperCase(), parseSortOrder(sort));
}
export function addConversationMessage(projectId, publicPlanId, rawInput) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    const message = rawInput.message?.trim();
    if (!message) {
        throw new Error("Missing required field: message");
    }
    if (!rawInput.from) {
        throw new Error("Missing required field: from");
    }
    return insertConversationMessageRow(normalizedProjectId, publicPlanId.toUpperCase(), {
        message,
        from: rawInput.from,
        createdOn: rawInput.created_on ?? new Date().toISOString()
    });
}
export function updatePlanDocument(projectId, publicPlanId, rawInput) {
    const normalizedProjectId = ensurePlanProjectContext(projectId);
    return updatePlanDocumentRow(normalizedProjectId, publicPlanId.toUpperCase(), validateUpdatePlanDocumentInput(rawInput), new Date().toISOString());
}
