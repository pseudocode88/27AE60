import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { ensureProjectIndexTable, getOrcaDbPath, openOrcaDb, projectIndexTableExists, withOrcaDb } from "../src/db.js";
import { createTestEnvironment } from "./helpers/test-env.js";
test("db helpers create and use the Orca project index database", () => {
    const env = createTestEnvironment("db");
    try {
        assert.equal(getOrcaDbPath(), path.join(env.dataDir, "orca.db"));
        const db = openOrcaDb();
        try {
            assert.equal(projectIndexTableExists(db), true);
        }
        finally {
            db.close();
        }
        const row = withOrcaDb((orcaDb) => orcaDb
            .prepare("INSERT INTO project_index (project_id, name, description, working_directory, status, created_on) VALUES (?, ?, ?, ?, ?, ?)")
            .run("ABCDEF", "Alpha", "Desc", "/tmp/alpha", "active", "2026-03-23T00:00:00.000Z"));
        assert.equal(Number(row.lastInsertRowid) > 0, true);
        assert.equal(fs.existsSync(path.join(env.dataDir, "orca.db")), true);
    }
    finally {
        env.cleanup();
    }
});
test("ensureProjectIndexTable migrates folder to working_directory", () => {
    const env = createTestEnvironment("db-migrate");
    try {
        const dbPath = path.join(env.dataDir, "orca.db");
        const legacyDb = new Database(dbPath);
        legacyDb.exec(`
			CREATE TABLE project_index (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				project_id TEXT UNIQUE NOT NULL,
				name TEXT NOT NULL,
				description TEXT NOT NULL,
				folder TEXT NOT NULL,
				status TEXT NOT NULL CHECK(status IN ('active', 'hold')),
				created_on TEXT NOT NULL
			);
		`);
        legacyDb.close();
        const db = new Database(dbPath);
        try {
            assert.equal(projectIndexTableExists(db), true);
            ensureProjectIndexTable(db);
            const columns = db
                .prepare("PRAGMA table_info(project_index)")
                .all();
            assert.deepEqual(columns.map((column) => column.name), ["id", "project_id", "name", "description", "working_directory", "status", "created_on"]);
        }
        finally {
            db.close();
        }
    }
    finally {
        env.cleanup();
    }
});
