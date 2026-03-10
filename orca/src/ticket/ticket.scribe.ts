import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCLI } from "../adapter/claude.js";

function formatCommentTimestamp(date: Date): string {
	const months = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	];
	const day = String(date.getUTCDate()).padStart(2, "0");
	const month = months[date.getUTCMonth()];
	const year = date.getUTCFullYear();
	const hour = String(date.getUTCHours()).padStart(2, "0");
	const minute = String(date.getUTCMinutes()).padStart(2, "0");

	return `${day}-${month}-${year} ${hour}:${minute}`;
}

function resolveSkillPath(fileName: string): string {
	const currentDir = path.dirname(fileURLToPath(import.meta.url));
	const candidates = [
		path.resolve(currentDir, "..", "skills", fileName),
		path.resolve(currentDir, "..", "..", "src", "skills", fileName)
	];

	for (const candidate of candidates) {
		if (fs.existsSync(candidate)) {
			return candidate;
		}
	}

	throw new Error(`Skill file not found: ${fileName}`);
}

function toProjectRelativePath(projectDir: string, absolutePath: string): string {
	const relative = path.relative(projectDir, absolutePath);

	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error(`Path must be inside project directory: ${absolutePath}`);
	}

	return relative;
}

export const scribe = {
	async createFile(projectDir: string, filePath: string, title: string, body: string): Promise<void> {
		const relativePath = toProjectRelativePath(projectDir, filePath);
		const taskPrompt = [
			`Create a new ticket file at '${relativePath}'.`,
			`Title: ${title}`,
			"Use this body content exactly after the H1 title:",
			body,
			`Append this comment entry under '# Comments' as the latest item:`,
			`System (${formatCommentTimestamp(new Date())}): Ticket created`,
			"Return only 'OK:SCRIBER' on success, otherwise 'ERROR:SCRIBER <reason>'."
		].join("\n\n");

		const output = await runCLI({
			projectDir,
			systemPrompt: fs.readFileSync(resolveSkillPath("skill-scribe.md"), "utf8"),
			allowedTools: "Read,Write,Grep",
			taskPrompt
		});

		if (output !== "OK:SCRIBER") {
			throw new Error(`Ticket Scribe error: ${output}`);
		}
	},

	async appendComment(projectDir: string, filePath: string, author: string, message: string): Promise<void> {
		const relativePath = toProjectRelativePath(projectDir, filePath);
		const taskPrompt = [
			`Append a new comment to '${relativePath}' under '# Comments' at the top.`,
			`Comment: ${author} (${formatCommentTimestamp(new Date())}): ${message}`,
			"Return only 'OK:SCRIBER' on success, otherwise 'ERROR:SCRIBER <reason>'."
		].join("\n\n");

		const output = await runCLI({
			projectDir,
			systemPrompt: fs.readFileSync(resolveSkillPath("skill-scribe.md"), "utf8"),
			allowedTools: "Read,Write,Grep",
			taskPrompt
		});

		if (output !== "OK:SCRIBER") {
			throw new Error(`Ticket Scribe error: ${output}`);
		}
	}
};
