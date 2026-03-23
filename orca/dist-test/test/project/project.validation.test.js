import assert from "node:assert/strict";
import os from "node:os";
import test from "node:test";
import { ProjectServiceError } from "../../src/project/project.errors.js";
import { parseProjectStatus, validateCreateInput } from "../../src/project/project.validation.js";
test("validateCreateInput trims strings and expands home-prefixed working directories", () => {
    const result = validateCreateInput({
        name: "  Example Project  ",
        description: "  Example Description  ",
        working_directory: "~/workspace"
    });
    assert.deepEqual(result, {
        name: "Example Project",
        description: "Example Description",
        working_directory: `${os.homedir()}/workspace`
    });
});
test("validateCreateInput rejects missing or non-absolute paths", () => {
    assert.throws(() => validateCreateInput({
        name: "Example",
        description: "",
        working_directory: "/tmp/example"
    }), (error) => error instanceof ProjectServiceError &&
        error.status === 400 &&
        error.message === "Missing required fields: description");
    assert.throws(() => validateCreateInput({
        name: "Example",
        description: "Desc",
        working_directory: "relative/path"
    }), /working_directory must be an absolute path/);
});
test("parseProjectStatus accepts known values and rejects invalid ones", () => {
    assert.equal(parseProjectStatus(undefined), undefined);
    assert.equal(parseProjectStatus(""), undefined);
    assert.equal(parseProjectStatus("active"), "active");
    assert.equal(parseProjectStatus("hold"), "hold");
    assert.throws(() => parseProjectStatus("draft"), /status must be 'active' or 'hold'/);
});
