import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { callClaude, callCodex, getAdapterBinPath } from "../../src/adapter/index.js";
function createStubCli(binName, responsePrefix) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), `${binName}-adapter-`));
    const binDir = path.join(rootDir, "bin");
    const binPath = path.join(binDir, binName);
    fs.mkdirSync(binDir, { recursive: true });
    fs.writeFileSync(binPath, [
        "#!/bin/sh",
        "if [ \"$1\" = \"fail\" ]; then",
        `  echo "${binName} failed" >&2`,
        "  exit 7",
        "fi",
        "printf '%s:' \"" + responsePrefix + "\"",
        "printf '%s' \"$*\""
    ].join("\n"), { mode: 0o755 });
    return rootDir;
}
test("callClaude uses the default Claude CLI arguments and returns stdout", async () => {
    const rootDir = createStubCli("claude", "claude-response");
    try {
        const result = await callClaude("project context", {
            binPath: path.join(rootDir, "bin", "claude")
        });
        assert.equal(result, "claude-response:--dangerously-skip-permissions -p project context");
    }
    finally {
        fs.rmSync(rootDir, { recursive: true, force: true });
    }
});
test("callCodex uses the default Codex CLI arguments and returns stdout", async () => {
    const rootDir = createStubCli("codex", "codex-response");
    try {
        const result = await callCodex("ticket context", {
            binPath: path.join(rootDir, "bin", "codex")
        });
        assert.equal(result, "codex-response:exec --dangerously-bypass-approvals-and-sandbox --json ticket context");
    }
    finally {
        fs.rmSync(rootDir, { recursive: true, force: true });
    }
});
test("adapter CLI wrappers surface non-zero exits", async () => {
    const rootDir = createStubCli("claude", "claude-response");
    try {
        await assert.rejects(callClaude("fail", {
            args: ["fail"],
            binPath: path.join(rootDir, "bin", "claude")
        }), /claude failed/i);
    }
    finally {
        fs.rmSync(rootDir, { recursive: true, force: true });
    }
});
test("getAdapterBinPath returns the explicit binPath override target when provided to the caller", async () => {
    const rootDir = createStubCli("codex", "codex-response");
    try {
        const explicitBinPath = path.join(rootDir, "bin", "codex");
        const result = await callCodex("override context", {
            args: ["custom", "argv"],
            binPath: explicitBinPath
        });
        assert.equal(result, "codex-response:custom argv");
    }
    finally {
        fs.rmSync(rootDir, { recursive: true, force: true });
    }
});
test("getAdapterBinPath matches system PATH resolution", () => {
    assert.equal(getAdapterBinPath("claude"), resolveExpectedBin("claude"));
    assert.equal(getAdapterBinPath("codex"), resolveExpectedBin("codex"));
});
function resolveExpectedBin(name) {
    try {
        return execSync(`which ${name}`, { encoding: "utf8" }).trim();
    }
    catch {
        return name;
    }
}
