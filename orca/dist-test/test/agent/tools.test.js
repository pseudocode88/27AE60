import assert from "node:assert/strict";
import test from "node:test";
import { agentTools, approve_plan, create_tickets, get_plan, update_plan_section } from "../../src/agent/tools.js";
import { getPlanDocument } from "../../src/plan/plan.service.js";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { createPlan } from "../../src/plan/plan.service.js";
import { getTicket, updateTicketStatus } from "../../src/ticket/ticket.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("agent tools read and mutate plan state using normalized ids", () => {
    const env = createTestEnvironment("agent-tools");
    const project = createProject({
        name: "Agent Tool Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        const plan = createPlan(project.project_id, { name: "Agent Test Plan" });
        const createdTickets = create_tickets({
            project_id: project.project_id.toLowerCase(),
            plan_id: plan.plan_id.toLowerCase(),
            tickets: [
                {
                    title: "Setup persistence",
                    description: "Build the persistence layer for tickets and why it is needed.",
                    story_type: "technical_story",
                    priority: "high",
                    acceptance_criteria: "- [ ] Schema exists",
                    implementation_notes: "Files: src/ticket/*",
                    blocked_by_titles: []
                },
                {
                    title: "Expose ticket routes",
                    description: "As a user, I want ticket endpoints so that tickets can be managed.",
                    story_type: "user_story",
                    priority: "medium",
                    acceptance_criteria: "- [ ] Routes exist",
                    implementation_notes: "Files: src/routes/*",
                    blocked_by_titles: ["Setup persistence"]
                }
            ]
        });
        assert.equal(createdTickets.status, "ok");
        assert.equal(createdTickets.ticket_ids.length, 2);
        assert.deepEqual(getTicket(project.project_id, createdTickets.ticket_ids[1] ?? "").blocked_by, [createdTickets.ticket_ids[0] ?? ""]);
        updateTicketStatus(project.project_id, createdTickets.ticket_ids[0] ?? "", {
            status: "in-progress"
        });
        updateTicketStatus(project.project_id, createdTickets.ticket_ids[0] ?? "", {
            status: "review"
        });
        updateTicketStatus(project.project_id, createdTickets.ticket_ids[0] ?? "", {
            status: "done"
        });
        assert.deepEqual(get_plan({ project_id: project.project_id.toLowerCase(), plan_id: plan.plan_id.toLowerCase() }), {
            plan_id: plan.plan_id,
            title: "Agent Test Plan",
            goal: "",
            scope: "",
            features: "",
            technical: "",
            acceptance: "",
            done_ticket_titles: ["Setup persistence"]
        });
        assert.deepEqual(update_plan_section({
            project_id: project.project_id.toLowerCase(),
            plan_id: plan.plan_id.toLowerCase(),
            section: "technical",
            content: "Use the service layer."
        }), { status: "ok", plan_id: plan.plan_id, section: "technical" });
        assert.equal(getPlanDocument(project.project_id, plan.plan_id).technical, "Use the service layer.");
        const approved = approve_plan({
            project_id: project.project_id.toLowerCase(),
            plan_id: plan.plan_id.toLowerCase()
        });
        assert.equal(approved.status, "ok");
        assert.equal(getPlanDocument(project.project_id, plan.plan_id).technical, "Use the service layer.");
        assert.equal(typeof approved.approved_at, "string");
        assert.deepEqual(Object.keys(agentTools).sort(), [
            "approve_plan",
            "create_tickets",
            "get_plan",
            "update_plan_section"
        ]);
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
