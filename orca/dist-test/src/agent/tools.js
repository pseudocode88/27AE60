import { getPlanDocument, listPlans, updatePlanDocument, updatePlanStatus } from "../plan/plan.service.js";
function normalizeProjectId(projectId) {
    return projectId.toUpperCase();
}
function normalizePlanId(planId) {
    return planId.toUpperCase();
}
export function get_plan(input) {
    const projectId = normalizeProjectId(input.project_id);
    const planId = normalizePlanId(input.plan_id);
    const document = getPlanDocument(projectId, planId);
    return {
        plan_id: planId,
        title: getPlanTitle(projectId, planId),
        goal: document.goal,
        scope: document.scope,
        features: document.features,
        technical: document.technical,
        acceptance: document.acceptance,
        // Ticketing is not implemented yet, so there is no persisted source for completed tickets.
        done_ticket_titles: []
    };
}
export function update_plan_section(input) {
    const projectId = normalizeProjectId(input.project_id);
    const planId = normalizePlanId(input.plan_id);
    updatePlanDocument(projectId, planId, {
        [input.section]: input.content
    });
    return {
        status: "ok",
        plan_id: planId,
        section: input.section
    };
}
export function approve_plan(input) {
    const projectId = normalizeProjectId(input.project_id);
    const planId = normalizePlanId(input.plan_id);
    const updatedPlan = updatePlanStatus(projectId, planId, {
        status: "plan approved"
    });
    return {
        status: "ok",
        plan_id: planId,
        approved_at: updatedPlan.modified_on
    };
}
function getPlanTitle(projectId, planId) {
    const plan = listPlans(projectId).find((entry) => entry.plan_id === planId);
    if (!plan) {
        throw new Error(`Plan not found: ${planId}`);
    }
    return plan.name;
}
export const agentTools = {
    get_plan,
    update_plan_section,
    approve_plan
};
