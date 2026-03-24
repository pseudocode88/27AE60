import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import { ensurePlansDb, ensurePlansDbSchema, getPlansDbPath } from "../../src/plan/plan.db.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("plans db schema includes tickets table and indexes", () => {
    const env = createTestEnvironment("ticket-db");
    const project = createProject({
        name: "Ticket DB Project",
        description: "Fixture",
        working_directory: env.workspaceDir
    });
    try {
        assert.equal(getPlansDbPath(project.project_id), path.join(env.dataDir, project.project_id, "plans.db"));
        ensurePlansDb(project.project_id);
        const db = new Database(getPlansDbPath(project.project_id));
        try {
            const tables = db
                .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
                .all();
            assert.equal(tables.some((table) => table.name === "tickets"), true);
            const indexes = db
                .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'tickets' ORDER BY name ASC")
                .all();
            assert.deepEqual(indexes.map((index) => index.name).filter((name) => name.startsWith("idx_tickets_")), ["idx_tickets_plan", "idx_tickets_project", "idx_tickets_status"]);
        }
        finally {
            db.close();
        }
    }
    finally {
        deleteProjectByProjectId(project.project_id);
        env.cleanup();
    }
});
test("ensurePlansDbSchema creates tickets table on a blank database", () => {
    const env = createTestEnvironment("ticket-db-schema");
    try {
        const db = new Database(path.join(env.dataDir, "plans.db"));
        try {
            ensurePlansDbSchema(db);
            const tables = db
                .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
                .all();
            assert.equal(tables.some((table) => table.name === "tickets"), true);
        }
        finally {
            db.close();
        }
    }
    finally {
        env.cleanup();
    }
});
