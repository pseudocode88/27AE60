import fs from "node:fs";
import path from "node:path";
import { getConfig } from "../config.js";

function toProjectFolderName(name: string): string {
	const slug = name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");

	return slug || "project";
}

export function buildProjectCodeRoot(workingDirectory: string, name: string): string {
	return path.join(workingDirectory, toProjectFolderName(name));
}

export function buildProjectDataRoot(projectId: string): string {
	const { dataDir } = getConfig();
	return path.join(dataDir, projectId);
}

export function ensureProjectDirectory(projectCodeRoot: string): void {
	fs.mkdirSync(projectCodeRoot, { recursive: true });
}

export function ensureProjectDataDirectory(projectId: string): void {
	fs.mkdirSync(buildProjectDataRoot(projectId), { recursive: true });
}

export function deleteProjectDataDirectory(projectId: string): void {
	fs.rmSync(buildProjectDataRoot(projectId), { recursive: true, force: true });
}
