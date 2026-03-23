import assert from "node:assert/strict";
import test from "node:test";
import { ProjectServiceError } from "../../src/project/project.errors.js";
import { deleteProjectByProjectId, ensureProjectExists, generateProjectId, getProjectByProjectId, insertProject, listProjectRows } from "../../src/project/project.repository.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("project repository generates unique ids and persists rows", () => {
    const env = createTestEnvironment("project-repo");
    try {
        const createdOn = "2026-03-23T00:00:00.000Z";
        const firstId = generateProjectId("Alpha Project");
        assert.equal(firstId, "ALPPRO");
        const first = insertProject({
            projectId: firstId,
            name: "Alpha Project",
            description: "First",
            workingDirectory: "/tmp/alpha",
            createdOn
        });
        const secondId = generateProjectId("Alpha Project");
        assert.equal(secondId, "ALPPR2");
        insertProject({
            projectId: secondId,
            name: "Alpha Project",
            description: "Second",
            workingDirectory: "/tmp/alpha-2",
            createdOn
        });
        assert.equal(generateProjectId("One"), "ONEXXX");
        assert.deepEqual(listProjectRows(), [
            first,
            getProjectByProjectId(secondId)
        ]);
        assert.deepEqual(listProjectRows("active").map((project) => project.project_id), [
            firstId,
            secondId
        ]);
        ensureProjectExists(firstId);
        assert.equal(deleteProjectByProjectId(firstId), 1);
        assert.equal(deleteProjectByProjectId(firstId), 0);
    }
    finally {
        env.cleanup();
    }
});
test("project repository throws when project ids or rows are missing", () => {
    const env = createTestEnvironment("project-repo-missing");
    try {
        assert.throws(() => getProjectByProjectId("MISSING"), (error) => {
            return (error instanceof ProjectServiceError &&
                error.status === 404 &&
                error.message === "Project not found");
        });
        assert.throws(() => ensureProjectExists("MISSING"), /Project not found/);
    }
    finally {
        env.cleanup();
    }
});
