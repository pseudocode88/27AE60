import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getConfig } from "./config.js";
import { ensureProjectIndexTable, projectIndexTableExists } from "./db.js";
function runInstall() {
    const { dataDir } = getConfig();
    const dataDirExists = fs.existsSync(dataDir);
    if (!dataDirExists) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, "orca.db");
    const dbFileExists = fs.existsSync(dbPath);
    const db = new Database(dbPath);
    try {
        const tableExists = projectIndexTableExists(db);
        if (!tableExists) {
            ensureProjectIndexTable(db);
        }
        if (dataDirExists && dbFileExists && tableExists) {
            return;
        }
    }
    finally {
        db.close();
    }
}
runInstall();
