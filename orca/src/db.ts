import path from "node:path";
import Database from "better-sqlite3";
import { getConfig } from "./config.js";

const PROJECT_INDEX_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  working_directory TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active', 'hold')),
  created_on TEXT NOT NULL
);
`;

function getProjectIndexColumns(db: Database.Database): string[] {
	const rows = db.prepare("PRAGMA table_info(project_index)").all() as Array<{ name: string }>;
	return rows.map((row) => row.name);
}

function migrateProjectIndexTable(db: Database.Database): void {
	if (!projectIndexTableExists(db)) {
		return;
	}

	const columns = getProjectIndexColumns(db);

	if (columns.includes("folder") && !columns.includes("working_directory")) {
		db.exec("ALTER TABLE project_index RENAME COLUMN folder TO working_directory");
	}
}

export function getOrcaDbPath(): string {
	return path.join(getConfig().dataDir, "orca.db");
}

export function openOrcaDb(): Database.Database {
	const db = new Database(getOrcaDbPath());
	db.exec(PROJECT_INDEX_SCHEMA);
	migrateProjectIndexTable(db);
	return db;
}

export function withOrcaDb<T>(fn: (db: Database.Database) => T): T {
	const db = openOrcaDb();

	try {
		return fn(db);
	} finally {
		db.close();
	}
}

export function projectIndexTableExists(db: Database.Database): boolean {
	const row = db
		.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'project_index'")
		.get();

	return Boolean(row);
}

export function ensureProjectIndexTable(db: Database.Database): void {
	db.exec(PROJECT_INDEX_SCHEMA);
	migrateProjectIndexTable(db);
}
