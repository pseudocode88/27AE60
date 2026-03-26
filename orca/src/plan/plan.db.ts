import path from "node:path";
import Database from "better-sqlite3";
import { buildProjectDataRoot } from "../project/project.filesystem.js";

const PLAN_INDEX_SCHEMA = `
CREATE TABLE IF NOT EXISTS plan_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'plan approved', 'ready for dev', 'in dev', 'in review', 'done', 'on hold', 'archived')),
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
  tickets TEXT NOT NULL DEFAULT '',
  assignee TEXT NOT NULL DEFAULT '',
  reviewer TEXT NOT NULL DEFAULT '',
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
	ensurePlanIndexStatuses(db);
	ensurePlanDocumentColumns(db);

	const rows = db
		.prepare("SELECT id FROM plan_index WHERE plan_id IS NULL OR plan_id = ''")
		.all() as Array<{ id: number }>;

	const updateStatement = db.prepare("UPDATE plan_index SET plan_id = ? WHERE id = ?");

	for (const row of rows) {
		updateStatement.run(`PL${row.id}`, row.id);
	}
}

function ensurePlanIndexStatuses(db: Database.Database): void {
	const createTableSql = (
		db
			.prepare(
				"SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'plan_index' LIMIT 1"
			)
			.get() as { sql?: string } | undefined
	)?.sql;

	if (
		createTableSql &&
		createTableSql.includes("'in dev'") &&
		createTableSql.includes("'in review'") &&
		createTableSql.includes("'done'") &&
		createTableSql.includes("'on hold'") &&
		createTableSql.includes("'archived'")
	) {
		return;
	}

	const tx = db.transaction(() => {
		db.exec(`
CREATE TABLE plan_index__migrated (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id TEXT UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'plan approved', 'ready for dev', 'in dev', 'in review', 'done', 'on hold', 'archived')),
  created_on TEXT NOT NULL,
  modified_on TEXT NOT NULL
);
`);
		db.exec(`
INSERT INTO plan_index__migrated (id, plan_id, name, status, created_on, modified_on)
SELECT id, plan_id, name, status, created_on, modified_on
FROM plan_index;
`);
		db.exec("DROP TABLE plan_index;");
		db.exec("ALTER TABLE plan_index__migrated RENAME TO plan_index;");
	});

	tx();
}

function ensurePlanDocumentColumns(db: Database.Database): void {
	const columns = new Set(
		(
			db.prepare("PRAGMA table_info(plan_document)").all() as Array<{
				name: string;
			}>
		).map((column) => column.name)
	);

	if (!columns.has("tickets")) {
		db.exec("ALTER TABLE plan_document ADD COLUMN tickets TEXT NOT NULL DEFAULT ''");
	}

	if (!columns.has("assignee")) {
		db.exec("ALTER TABLE plan_document ADD COLUMN assignee TEXT NOT NULL DEFAULT ''");
	}

	if (!columns.has("reviewer")) {
		db.exec("ALTER TABLE plan_document ADD COLUMN reviewer TEXT NOT NULL DEFAULT ''");
	}
}
