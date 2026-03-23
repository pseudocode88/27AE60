import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { buildJarredContext } from "../../../src/agent/jarred/context-builder.js";
import { createProject, deleteProjectByProjectId } from "../../../src/project/project.service.js";
import { createPlan, updatePlanDocument } from "../../../src/plan/plan.service.js";
test("buildJarredContext assembles escaped planner context from plan data", () => {
    const previousDataDir = process.env.DATA_DIR;
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "jarred-context-builder-"));
    const dataDir = path.join(tempRoot, "data");
    const workspaceDir = path.join(tempRoot, "workspace");
    process.env.DATA_DIR = dataDir;
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(workspaceDir, { recursive: true });
    let projectId;
    try {
        const project = createProject({
            name: "Jarred Context Builder Test",
            description: "Test fixture",
            working_directory: workspaceDir
        });
        projectId = project.project_id;
        const plan = createPlan(projectId, { name: "Planner Prompt Assembly" });
        updatePlanDocument(projectId, plan.plan_id, {
            goal: "Capture the target prompt context.",
            scope: "- In scope: prompt assembly\n- Out of scope: transport",
            technical: "Use XML-like tags and escape message content."
        });
        const plansDbPath = path.join(dataDir, projectId, "plans.db");
        const db = new Database(plansDbPath);
        const planRow = db
            .prepare("SELECT id FROM plan_index WHERE plan_id = ? LIMIT 1")
            .get(plan.plan_id);
        db.prepare(`
			INSERT INTO plan_conversation_history (plan_id, message, "from", created_on)
			VALUES (?, ?, ?, ?)
			`).run(planRow.id, "Need the final prompt shape.", "Human", "2026-03-23T04:00:00.000Z");
        db.close();
        const context = buildJarredContext({
            project_id: projectId.toLowerCase(),
            plan_id: plan.plan_id.toLowerCase(),
            skill: "planner",
            message: "Please draft <goal> & confirm."
        });
        assert.match(context, /<attributes>\nproject_id: JARCON\nplan_id: PL1/);
        assert.match(context, /plan_name: Planner Prompt Assembly/);
        assert.match(context, /selected_skill: planner/);
        assert.match(context, /<working-memory>\n## Goal\nCapture the target prompt context\./);
        assert.match(context, /## Scope\n- In scope: prompt assembly\n- Out of scope: transport/);
        assert.match(context, /## Technical\nUse XML-like tags and escape message content\./);
        assert.match(context, /<conversation-history>\n\[2026-03-23T04:00:00.000Z\] Human: Need the final prompt shape\./);
        assert.match(context, /<message>\nPlease draft &lt;goal&gt; &amp; confirm\.\n<\/message>/);
        assert.ok(context.includes("<system-instruction>"));
        assert.ok(context.includes("<tool-definition>"));
        assert.ok(context.includes("<skill>"));
    }
    finally {
        if (projectId) {
            deleteProjectByProjectId(projectId);
        }
        if (previousDataDir === undefined) {
            delete process.env.DATA_DIR;
        }
        else {
            process.env.DATA_DIR = previousDataDir;
        }
        fs.rmSync(tempRoot, { recursive: true, force: true });
    }
});
test("buildJarredContext renders empty memory and conversation as None", () => {
    const previousDataDir = process.env.DATA_DIR;
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "jarred-context-builder-empty-"));
    const dataDir = path.join(tempRoot, "data");
    const workspaceDir = path.join(tempRoot, "workspace");
    process.env.DATA_DIR = dataDir;
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(workspaceDir, { recursive: true });
    let projectId;
    try {
        const project = createProject({
            name: "Jarred Empty Context Test",
            description: "Test fixture",
            working_directory: workspaceDir
        });
        projectId = project.project_id;
        const plan = createPlan(projectId, { name: "Ticket Prompt Assembly" });
        const context = buildJarredContext({
            project_id: projectId,
            plan_id: plan.plan_id,
            skill: "ticket-writer",
            message: "Summarize > nothing"
        });
        assert.match(context, /selected_skill: ticket-writer/);
        assert.match(context, /<working-memory>\nNone\n<\/working-memory>/);
        assert.match(context, /<conversation-history>\nNone\n<\/conversation-history>/);
        assert.match(context, /<message>\nSummarize &gt; nothing\n<\/message>/);
    }
    finally {
        if (projectId) {
            deleteProjectByProjectId(projectId);
        }
        if (previousDataDir === undefined) {
            delete process.env.DATA_DIR;
        }
        else {
            process.env.DATA_DIR = previousDataDir;
        }
        fs.rmSync(tempRoot, { recursive: true, force: true });
    }
});
