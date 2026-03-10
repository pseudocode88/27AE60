import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCLI } from "../adapter/claude.js";
import type { TicketSummaryItem } from "./ticket.types.js";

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

export const briefer = {
	async generateBrief(projectId: string, projectDir: string, todoTickets: TicketSummaryItem[]): Promise<string> {
		const generated = formatCommentTimestamp(new Date());

		if (todoTickets.length === 0) {
			return `# Ticket Summary — ${projectId}\nGenerated: ${generated}\n\nNo open tickets.\n`;
		}

		const ticketList = todoTickets
			.map((ticket) => {
				const relativePath = toProjectRelativePath(projectDir, ticket.body_path);
				return `- ${ticket.ticket_id} | ${ticket.title} | ${relativePath}`;
			})
			.join("\n");

		const taskPrompt = [
			`Project ID: ${projectId}`,
			`Generated timestamp: ${generated}`,
			"Use the following todo tickets (ticket_id | title | path):",
			ticketList,
			"Read each file and extract the first line in the '## Brief' section.",
			"If a brief is missing or empty, use '(none)'.",
			"Return only the markdown dependency brief in the required format."
		].join("\n\n");

		return runCLI({
			projectDir,
			systemPrompt: fs.readFileSync(resolveSkillPath("skill-briefer.md"), "utf8"),
			allowedTools: "Read,Grep",
			taskPrompt
		});
	}
};
