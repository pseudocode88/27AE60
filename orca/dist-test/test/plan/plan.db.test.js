import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { ensurePlansDb, ensurePlansDbSchema, getPlansDbPath, openPlansDb, withPlansDb } from "../../src/plan/plan.db.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("plan db helpers create schemas and backfill public ids", () => {
    const env = createTestEnvironment("plan-db");
    const project = createProject({
        name: "Plan DB Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        assert.equal(getPlansDbPath(project.project_id), path.join(env.dataDir, project.project_id, "plans.db"));
        assert.equal(fs.existsSync(getPlansDbPath(project.project_id)), true);
        withPlansDb(project.project_id, (db) => {
            db.prepare("INSERT INTO plan_index (plan_id, name, status, created_on, modified_on) VALUES (?, ?, ?, ?, ?)").run("", "Legacy", "draft", "2026-03-23T00:00:00.000Z", "2026-03-23T00:00:00.000Z");
            ensurePlansDbSchema(db);
            const ids = db
                .prepare("SELECT plan_id FROM plan_index ORDER BY id ASC")
                .all();
            assert.equal(ids[0]?.plan_id, "PL1");
        });
        const db = openPlansDb(project.project_id);
        db.close();
        ensurePlansDb(project.project_id);
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("ensurePlansDbSchema creates all plan tables on a blank database", () => {
    const env = createTestEnvironment("plan-db-schema");
    try {
        const dbPath = path.join(env.dataDir, "plans.db");
        const db = new Database(dbPath);
        try {
            ensurePlansDbSchema(db);
            const tables = db
                .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
                .all();
            assert.deepEqual(tables
                .map((table) => table.name)
                .filter((name) => name.startsWith("plan_")), ["plan_conversation_history", "plan_document", "plan_index"]);
        }
        finally {
            db.close();
        }
    }
    finally {
        env.cleanup();
    }
});
