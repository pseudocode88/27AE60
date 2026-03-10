import path from "node:path";
import Database from "better-sqlite3";
import { getConfig } from "../config.js";

const TICKET_INDEX_SCHEMA = `
CREATE TABLE IF NOT EXISTS ticket_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('feature', 'issue', 'chore')),
  body_path TEXT NOT NULL,
  blocked_by TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK(status IN ('todo', 'in progress', 'review', 'done', 'hold')) DEFAULT 'todo',
  assignee TEXT,
  reviewer TEXT,
  created_on TEXT NOT NULL,
  modified_on TEXT NOT NULL,
  closed_on TEXT
);
`;

export function getTicketDbPath(projectId: string): string {
	return path.join(getConfig().dataDir, projectId, "ticket.db");
}

export function openTicketDb(projectId: string): Database.Database {
	const db = new Database(getTicketDbPath(projectId));
	db.exec(TICKET_INDEX_SCHEMA);
	return db;
}

export function withTicketDb<T>(projectId: string, fn: (db: Database.Database) => T): T {
	const db = openTicketDb(projectId);

	try {
		return fn(db);
	} finally {
		db.close();
	}
}
