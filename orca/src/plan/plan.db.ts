import path from "node:path";
import Database from "better-sqlite3";
import { buildProjectDataRoot } from "../project/project.filesystem.js";

const PLAN_INDEX_SCHEMA = `
CREATE TABLE IF NOT EXISTS plan_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'plan approved', 'ready for dev')),
  created_on TEXT NOT NULL,
  modified_on TEXT NOT NULL
);
`;

const PLAN_DOCUMENT_SCHEMA = `
CREATE TABLE IF NOT EXISTS plan_document (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL UNIQUE,
  goal TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL DEFAULT '',
  features TEXT NOT NULL DEFAULT '',
  technical TEXT NOT NULL DEFAULT '',
  acceptance TEXT NOT NULL DEFAULT '',
  supersedes INTEGER NULL,
  FOREIGN KEY(plan_id) REFERENCES plan_index(id) ON DELETE CASCADE,
  FOREIGN KEY(supersedes) REFERENCES plan_index(id) ON DELETE SET NULL
);
`;

const PLAN_CONVERSATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS plan_conversation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL,
  message TEXT NOT NULL,
  "from" TEXT NOT NULL CHECK("from" IN ('Human', 'Jarred', 'Tool Call')),
  created_on TEXT NOT NULL,
  FOREIGN KEY(plan_id) REFERENCES plan_index(id) ON DELETE CASCADE
);
`;

const TICKETS_SCHEMA = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  story_type TEXT NOT NULL CHECK(story_type IN ('user_story', 'technical_story', 'design_story')),
  priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in-progress', 'review', 'done')),
  acceptance_criteria TEXT NOT NULL,
  implementation_notes TEXT NOT NULL,
  blocked_by TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(plan_id) REFERENCES plan_index(plan_id) ON DELETE CASCADE
);
`;

const TICKETS_PLAN_INDEX = `
CREATE INDEX IF NOT EXISTS idx_tickets_plan ON tickets(plan_id);
`;

const TICKETS_PROJECT_INDEX = `
CREATE INDEX IF NOT EXISTS idx_tickets_project ON tickets(project_id);
`;

const TICKETS_STATUS_INDEX = `
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
`;

export function getPlansDbPath(projectId: string): string {
	return path.join(buildProjectDataRoot(projectId), "plans.db");
}

export function openPlansDb(projectId: string): Database.Database {
	const db = new Database(getPlansDbPath(projectId));
	db.pragma("foreign_keys = ON");
	ensurePlansDbSchema(db);
	return db;
}

export function withPlansDb<T>(projectId: string, fn: (db: Database.Database) => T): T {
	const db = openPlansDb(projectId);

	try {
		return fn(db);
	} finally {
		db.close();
	}
}

export function ensurePlansDb(projectId: string): void {
	const db = openPlansDb(projectId);

	db.close();
}

export function ensurePlansDbSchema(db: Database.Database): void {
	db.exec(PLAN_INDEX_SCHEMA);
	db.exec(PLAN_DOCUMENT_SCHEMA);
	db.exec(PLAN_CONVERSATION_SCHEMA);
	db.exec(TICKETS_SCHEMA);
	db.exec(TICKETS_PLAN_INDEX);
	db.exec(TICKETS_PROJECT_INDEX);
	db.exec(TICKETS_STATUS_INDEX);

	const rows = db
		.prepare("SELECT id FROM plan_index WHERE plan_id IS NULL OR plan_id = ''")
		.all() as Array<{ id: number }>;

	const updateStatement = db.prepare("UPDATE plan_index SET plan_id = ? WHERE id = ?");

	for (const row of rows) {
		updateStatement.run(`PL${row.id}`, row.id);
	}
}
