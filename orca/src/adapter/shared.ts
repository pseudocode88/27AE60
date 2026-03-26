import fs from "node:fs";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import chalk from "chalk";

const DEFAULT_TIMEOUT_MS = 120_000;
const APP_ROOT = findAppRoot(path.dirname(fileURLToPath(import.meta.url)));

export type AdapterCliName = "claude" | "codex";

export type RunAdapterCliOptions = {
	args?: string[];
	cwd?: string;
	timeoutMs?: number;
	binPath?: string;
};

export function getAdapterBinPath(name: AdapterCliName): string {
	try {
		return execSync(`which ${name}`, { encoding: "utf8" }).trim();
	} catch {
		return name;
	}
}

function logAdapterEvent(label: "MESSAGE SUBMIT" | "RESPONSE", content: string): void {
	const colorize = label === "MESSAGE SUBMIT" ? chalk.green : chalk.yellow;
	const formatted = `>>>> ${label}\n------------------------------\n${content}`;

	console.log(colorize(formatted));
}

function findAppRoot(startDir: string): string {
	let currentDir = startDir;

	while (true) {
		if (fs.existsSync(path.join(currentDir, "package.json"))) {
			return currentDir;
		}

		const parentDir = path.dirname(currentDir);

		if (parentDir === currentDir) {
			throw new Error("Unable to locate project root for adapter binaries");
		}

		currentDir = parentDir;
	}
}

export async function runAdapterCli(
	name: AdapterCliName,
	contextMessage: string,
	options: RunAdapterCliOptions = {}
): Promise<string> {
	if (contextMessage.trim().length === 0) {
		throw new Error(`${name} context message is required`);
	}

	const binPath = options.binPath ?? getAdapterBinPath(name);
	const args = options.args ?? [contextMessage];

	logAdapterEvent("MESSAGE SUBMIT", contextMessage);

	if (options.binPath && !fs.existsSync(binPath)) {
		throw new Error(`CLI binary not found: ${binPath}`);
	}

	return new Promise((resolve, reject) => {
		const child = spawn(binPath, args, {
			cwd: options.cwd ?? APP_ROOT,
			env: process.env,
			stdio: ["ignore", "pipe", "pipe"]
		});

		let stdout = "";
		let stderr = "";
		let settled = false;

		const timeout = setTimeout(() => {
			if (settled) {
				return;
			}

			settled = true;
			child.kill("SIGKILL");
			reject(new Error(`${name} CLI timed out after ${options.timeoutMs ?? DEFAULT_TIMEOUT_MS}ms`));
		}, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

		child.stdout.on("data", (chunk: Buffer | string) => {
			stdout += chunk.toString();
		});

		child.stderr.on("data", (chunk: Buffer | string) => {
			stderr += chunk.toString();
		});

		child.on("error", (error) => {
			if (settled) {
				return;
			}

			settled = true;
			clearTimeout(timeout);
			reject(error);
		});

		child.on("close", (code) => {
			if (settled) {
				return;
			}

			settled = true;
			clearTimeout(timeout);

			if (code !== 0) {
				const message = stderr.trim() || stdout.trim() || `${name} CLI exited with code ${code}`;
				reject(new Error(message));
				return;
			}

			const response = stdout.trim();
			logAdapterEvent("RESPONSE", response);
			resolve(response);
		});
	});
}
