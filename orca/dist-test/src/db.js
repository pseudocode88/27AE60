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
function getProjectIndexColumns(db) {
    const rows = db.prepare("PRAGMA table_info(project_index)").all();
    return rows.map((row) => row.name);
}
function migrateProjectIndexTable(db) {
    if (!projectIndexTableExists(db)) {
        return;
    }
    const columns = getProjectIndexColumns(db);
    if (columns.includes("folder") && !columns.includes("working_directory")) {
        db.exec("ALTER TABLE project_index RENAME COLUMN folder TO working_directory");
    }
}
export function getOrcaDbPath() {
    return path.join(getConfig().dataDir, "orca.db");
}
export function openOrcaDb() {
    const db = new Database(getOrcaDbPath());
    db.exec(PROJECT_INDEX_SCHEMA);
    migrateProjectIndexTable(db);
    return db;
}
export function withOrcaDb(fn) {
    const db = openOrcaDb();
    try {
        return fn(db);
    }
    finally {
        db.close();
    }
}
export function projectIndexTableExists(db) {
    const row = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'project_index'")
        .get();
    return Boolean(row);
}
export function ensureProjectIndexTable(db) {
    db.exec(PROJECT_INDEX_SCHEMA);
    migrateProjectIndexTable(db);
}
