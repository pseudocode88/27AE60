import { getPlanDocument, listPlans, updatePlanDocument, updatePlanStatus } from "../plan/plan.service.js";
import { createTicketsBatch, listTickets } from "../ticket/ticket.service.js";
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
    const doneTickets = listTickets(projectId, {
        plan_id: planId,
        status: "done"
    });
    return {
        plan_id: planId,
        title: getPlanTitle(projectId, planId),
        goal: document.goal,
        scope: document.scope,
        features: document.features,
        technical: document.technical,
        acceptance: document.acceptance,
        done_ticket_titles: doneTickets.tickets.map((ticket) => ticket.title)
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
export function create_tickets(input) {
    const projectId = normalizeProjectId(input.project_id);
    const planId = normalizePlanId(input.plan_id);
    const created = createTicketsBatch(projectId, {
        project_id: projectId,
        plan_id: planId,
        tickets: input.tickets
    });
    return {
        status: "ok",
        ticket_ids: created.ticket_ids,
        dependency_graph: created.dependency_graph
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
    approve_plan,
    create_tickets
};
