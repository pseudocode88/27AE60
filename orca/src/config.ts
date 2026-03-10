import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: path.join(appRoot, ".env") });

const DEFAULT_PORT = 3000;
const DEFAULT_DATA_DIR = "./data";

export type OrcaConfig = {
	port: number;
	dataDir: string;
	anthropicApiKey: string;
	claudeModel: string;
	claudeBin: string;
};

export function getConfig(): OrcaConfig {
	const portValue = process.env.PORT;
	const parsedPort = portValue ? Number.parseInt(portValue, 10) : DEFAULT_PORT;

	if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
		throw new Error("PORT must be a positive integer");
	}

	const envDataDir = process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
	const resolvedDataDir = path.isAbsolute(envDataDir)
		? envDataDir
		: path.resolve(appRoot, envDataDir);

	return {
		port: parsedPort,
		dataDir: resolvedDataDir,
		anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
		claudeModel: process.env.CLAUDE_MODEL ?? "claude-sonnet-4-20250514",
		claudeBin: process.env.CLAUDE_BIN?.trim() ?? ""
	};
}
