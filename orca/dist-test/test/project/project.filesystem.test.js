import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { buildProjectCodeRoot, buildProjectDataRoot, deleteProjectDataDirectory, ensureProjectDataDirectory, ensureProjectDirectory } from "../../src/project/project.filesystem.js";
import { createTestEnvironment } from "../helpers/test-env.js";
test("project filesystem helpers build deterministic paths", () => {
    const env = createTestEnvironment("project-fs");
    try {
        assert.equal(buildProjectCodeRoot("/tmp/workspace", "  My Example Project  "), path.join("/tmp/workspace", "my-example-project"));
        assert.equal(buildProjectCodeRoot("/tmp/workspace", "!!!"), path.join("/tmp/workspace", "project"));
        assert.equal(buildProjectDataRoot("ABC123"), path.join(env.dataDir, "ABC123"));
    }
    finally {
        env.cleanup();
    }
});
test("project filesystem helpers create and delete project directories", () => {
    const env = createTestEnvironment("project-fs-write");
    try {
        const codeRoot = path.join(env.workspaceDir, "my-project");
        ensureProjectDirectory(codeRoot);
        assert.equal(fs.existsSync(codeRoot), true);
        ensureProjectDataDirectory("PROJ01");
        const dataRoot = buildProjectDataRoot("PROJ01");
        assert.equal(fs.existsSync(dataRoot), true);
        deleteProjectDataDirectory("PROJ01");
        assert.equal(fs.existsSync(dataRoot), false);
    }
    finally {
        env.cleanup();
    }
});
