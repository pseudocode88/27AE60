import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { getConfig } from "../src/config.js";
import { createTestEnvironment } from "./helpers/test-env.js";
test("getConfig returns defaults and resolves a relative data directory", () => {
    const previousDataDir = process.env.DATA_DIR;
    const previousPort = process.env.PORT;
    delete process.env.DATA_DIR;
    delete process.env.PORT;
    try {
        const config = getConfig();
        assert.equal(config.port, 3000);
        assert.equal(config.dataDir, path.resolve("/Users/jaison.justus/Personal/Code/27AE60/orca", "data"));
    }
    finally {
        if (previousDataDir === undefined) {
            delete process.env.DATA_DIR;
        }
        else {
            process.env.DATA_DIR = previousDataDir;
        }
        if (previousPort === undefined) {
            delete process.env.PORT;
        }
        else {
            process.env.PORT = previousPort;
        }
    }
});
test("getConfig uses absolute DATA_DIR and explicit PORT", () => {
    const env = createTestEnvironment("config");
    process.env.DATA_DIR = env.dataDir;
    process.env.PORT = "4123";
    try {
        const config = getConfig();
        assert.equal(config.port, 4123);
        assert.equal(config.dataDir, env.dataDir);
    }
    finally {
        env.cleanup();
    }
});
test("getConfig rejects non-positive or non-integer ports", () => {
    const previousPort = process.env.PORT;
    process.env.PORT = "0";
    try {
        assert.throws(() => getConfig(), /PORT must be a positive integer/);
        process.env.PORT = "NaN";
        assert.throws(() => getConfig(), /PORT must be a positive integer/);
    }
    finally {
        if (previousPort === undefined) {
            delete process.env.PORT;
        }
        else {
            process.env.PORT = previousPort;
        }
    }
});
