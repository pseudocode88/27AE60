import { execSync, spawn } from "node:child_process";
import { getConfig } from "../config.js";

const DEFAULT_TIMEOUT_MS = 120_000;

function resolveBin(name: string): string {
	try {
		return execSync(`which ${name}`, { encoding: "utf8" }).trim();
	} catch {
		return name;
	}
}

const FALLBACK_CLAUDE_BIN = resolveBin("claude");

export type RunCLIParams = {
	projectDir: string;
	systemPrompt: string;
	allowedTools: string;
	taskPrompt: string;
	timeoutMs?: number;
};

export function runCLI(params: RunCLIParams): Promise<string> {
	return new Promise((resolve, reject) => {
		const { claudeModel, claudeBin } = getConfig();
		const selectedClaudeBin = claudeBin || FALLBACK_CLAUDE_BIN;
		const args = [
			"--model",
			claudeModel,
			"--dangerously-skip-permissions",
			"--system-prompt",
			params.systemPrompt,
			"--allowedTools",
			params.allowedTools,
			"--print",
			params.taskPrompt
		];

		const child = spawn(selectedClaudeBin, args, {
			cwd: params.projectDir,
			stdio: ["ignore", "pipe", "pipe"],
			env: process.env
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
			reject(new Error("Claude invocation timed out"));
		}, params.timeoutMs ?? DEFAULT_TIMEOUT_MS);

		child.stdout.on("data", (chunk: Buffer) => {
			stdout += chunk.toString();
		});

		child.stderr.on("data", (chunk: Buffer) => {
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
				const message = stderr.trim() || stdout.trim() || `Claude exited with code ${code}`;
				reject(new Error(message));
				return;
			}

			resolve(stdout.trim());
		});
	});
}
