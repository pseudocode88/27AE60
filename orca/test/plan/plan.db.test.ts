import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { createProject, deleteProjectByProjectId } from "../../src/project/project.service.js";
import {
	ensurePlansDb,
	ensurePlansDbSchema,
	getPlansDbPath,
	openPlansDb,
	withPlansDb
} from "../../src/plan/plan.db.js";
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
			db.prepare(
				"INSERT INTO plan_index (plan_id, name, status, created_on, modified_on) VALUES (?, ?, ?, ?, ?)"
			).run("", "Legacy", "draft", "2026-03-23T00:00:00.000Z", "2026-03-23T00:00:00.000Z");
			ensurePlansDbSchema(db);

			const ids = db
				.prepare("SELECT plan_id FROM plan_index ORDER BY id ASC")
				.all() as Array<{ plan_id: string }>;
			assert.equal(ids[0]?.plan_id, "PL1");
		});

		const db = openPlansDb(project.project_id);
		db.close();
		ensurePlansDb(project.project_id);
	} finally {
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
				.all() as Array<{ name: string }>;
			assert.deepEqual(
				tables
					.map((table) => table.name)
					.filter((name) => name.startsWith("plan_")),
				["plan_conversation_history", "plan_document", "plan_index"]
			);

			const columns = db
				.prepare("PRAGMA table_info(plan_document)")
				.all() as Array<{ name: string }>;
			assert.equal(columns.some((column) => column.name === "tickets"), true);
			assert.equal(columns.some((column) => column.name === "assignee"), true);
			assert.equal(columns.some((column) => column.name === "reviewer"), true);
		} finally {
			db.close();
		}
	} finally {
		env.cleanup();
	}
});

test("ensurePlansDbSchema migrates legacy plan status constraints", () => {
	const env = createTestEnvironment("plan-db-status-migration");

	try {
		const dbPath = path.join(env.dataDir, "plans.db");
		const db = new Database(dbPath);

		try {
			db.exec(`
CREATE TABLE plan_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'plan approved', 'ready for dev')),
  created_on TEXT NOT NULL,
  modified_on TEXT NOT NULL
);
`);
			db.exec(`
CREATE TABLE plan_document (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL UNIQUE,
  goal TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT '',
  features TEXT NOT NULL DEFAULT '',
  technical TEXT NOT NULL DEFAULT '',
  acceptance TEXT NOT NULL DEFAULT '',
  tickets TEXT NOT NULL DEFAULT '',
  assignee TEXT NOT NULL DEFAULT '',
  reviewer TEXT NOT NULL DEFAULT '',
  supersedes INTEGER NULL
);
`);
			db.exec(`
CREATE TABLE plan_conversation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL,
  message TEXT NOT NULL,
  "from" TEXT NOT NULL CHECK("from" IN ('Human', 'Jarred', 'Tool Call')),
  created_on TEXT NOT NULL
);
`);
			db.prepare(
				"INSERT INTO plan_index (plan_id, name, status, created_on, modified_on) VALUES (?, ?, ?, ?, ?)"
			).run("PL1", "Legacy", "draft", "2026-03-23T00:00:00.000Z", "2026-03-23T00:00:00.000Z");

			ensurePlansDbSchema(db);

			db.prepare("UPDATE plan_index SET status = ? WHERE plan_id = ?").run("in review", "PL1");
			const row = db
				.prepare("SELECT status FROM plan_index WHERE plan_id = ?")
				.get("PL1") as { status: string };
			assert.equal(row.status, "in review");
		} finally {
			db.close();
		}
	} finally {
		env.cleanup();
	}
});
