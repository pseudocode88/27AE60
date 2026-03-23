import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

type TestEnvironment = {
	rootDir: string;
	dataDir: string;
	workspaceDir: string;
	cleanup: () => void;
};

export function createTestEnvironment(prefix: string): TestEnvironment {
	const previousDataDir = process.env.DATA_DIR;
	const previousPort = process.env.PORT;
	const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
	const dataDir = path.join(rootDir, "data");
	const workspaceDir = path.join(rootDir, "workspace");

	fs.mkdirSync(dataDir, { recursive: true });
	fs.mkdirSync(workspaceDir, { recursive: true });

	process.env.DATA_DIR = dataDir;
	delete process.env.PORT;

	return {
		rootDir,
		dataDir,
		workspaceDir,
		cleanup: () => {
			if (previousDataDir === undefined) {
				delete process.env.DATA_DIR;
			} else {
				process.env.DATA_DIR = previousDataDir;
			}

			if (previousPort === undefined) {
				delete process.env.PORT;
			} else {
				process.env.PORT = previousPort;
			}

			fs.rmSync(rootDir, { recursive: true, force: true });
		}
	};
}

export function readJson<T>(response: Response): Promise<T> {
	return response.json() as Promise<T>;
}

export function assertErrorStatus(
	value: unknown,
	expected: { status: number; message: string }
): void {
	assert.deepEqual(value, expected);
}
