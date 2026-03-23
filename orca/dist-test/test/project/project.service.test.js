import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { getOrcaDbPath } from "../../src/db.js";
import { ProjectServiceError, toHttpError as toProjectHttpError } from "../../src/project/project.errors.js";
import { createProject, deleteProjectByProjectId, getProjectByProjectId, isProjectStatus, listProjects } from "../../src/project/project.service.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("project service creates, lists, fetches, and deletes projects with backing files", () => {
    const env = createTestEnvironment("project-service");
    let projectId;
    try {
        const created = createProject({
            name: "Alpha Project",
            description: "Primary fixture",
            working_directory: env.workspaceDir
        });
        projectId = created.project_id;
        assert.equal(created.project_id, "ALPPRO");
        assert.equal(created.working_directory, path.join(env.workspaceDir, "alpha-project"));
        assert.equal(fs.existsSync(created.working_directory), true);
        assert.equal(fs.existsSync(path.join(env.dataDir, created.project_id, "plans.db")), true);
        assert.equal(fs.existsSync(getOrcaDbPath()), true);
        assert.deepEqual(listProjects(), [created]);
        assert.deepEqual(listProjects("active"), [created]);
        assert.deepEqual(getProjectByProjectId(created.project_id.toLowerCase()), created);
        assert.equal(isProjectStatus("active"), true);
        assert.equal(isProjectStatus("hold"), true);
        assert.equal(isProjectStatus("draft"), false);
        const deleted = deleteProjectByProjectId(created.project_id.toLowerCase());
        assert.deepEqual(deleted, { project_id: created.project_id, deleted: true });
        assert.deepEqual(listProjects(), []);
        assert.equal(fs.existsSync(path.join(env.dataDir, created.project_id)), false);
        projectId = undefined;
    }
    finally {
        if (projectId) {
            deleteProjectByProjectId(projectId);
        }
        env.cleanup();
    }
});
test("project service rolls back database insert when project directory setup fails", () => {
    const env = createTestEnvironment("project-service-rollback");
    const blockingFile = path.join(env.workspaceDir, "alpha-project");
    fs.writeFileSync(blockingFile, "not a directory");
    try {
        assert.throws(() => createProject({
            name: "Alpha Project",
            description: "Primary fixture",
            working_directory: env.workspaceDir
        }));
        const db = new Database(getOrcaDbPath());
        try {
            const count = db
                .prepare("SELECT COUNT(*) as count FROM project_index")
                .get();
            assert.equal(count.count, 0);
        }
        finally {
            db.close();
        }
    }
    finally {
        env.cleanup();
    }
});
test("project service error mapping preserves service errors", () => {
    assert.deepEqual(toProjectHttpError(new ProjectServiceError(409, "Conflict")), { status: 409, message: "Conflict" });
    assert.deepEqual(toProjectHttpError(new Error("boom")), {
        status: 500,
        message: "Internal server error"
    });
});
