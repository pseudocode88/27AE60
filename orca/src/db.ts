import path from "node:path";
import Database from "better-sqlite3";
import { getConfig } from "./config.js";

const PROJECT_INDEX_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  folder TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active', 'hold')),
  created_on TEXT NOT NULL
);
`;

export function getOrcaDbPath(): string {
	return path.join(getConfig().dataDir, "orca.db");
}

export function openOrcaDb(): Database.Database {
	const db = new Database(getOrcaDbPath());
	db.exec(PROJECT_INDEX_SCHEMA);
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
}
