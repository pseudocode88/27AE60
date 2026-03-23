import fs from "node:fs";
import path from "node:path";

const rootDir = new URL("..", import.meta.url);
const outputRoot = process.argv[2] ?? "dist";

const copies = [
	["src/agent/jarred/persona.md", `${outputRoot}/agent/jarred/persona.md`],
	["src/agent/jarred/tools.md", `${outputRoot}/agent/jarred/tools.md`],
	["src/agent/skills/skill-planner.md", `${outputRoot}/agent/skills/skill-planner.md`],
	["src/agent/skills/skill-ticket-writer.md", `${outputRoot}/agent/skills/skill-ticket-writer.md`]
];

for (const [source, destination] of copies) {
	const sourcePath = new URL(source, rootDir);
	const destinationPath = new URL(destination, rootDir);

	fs.mkdirSync(path.dirname(destinationPath.pathname), { recursive: true });
	fs.copyFileSync(sourcePath, destinationPath);
}
