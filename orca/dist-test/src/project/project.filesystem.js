import fs from "node:fs";
import path from "node:path";
import { getConfig } from "../config.js";
function toProjectFolderName(name) {
    const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "project";
}
export function buildProjectCodeRoot(workingDirectory, name) {
    return path.join(workingDirectory, toProjectFolderName(name));
}
export function buildProjectDataRoot(projectId) {
    const { dataDir } = getConfig();
    return path.join(dataDir, projectId);
}
export function ensureProjectDirectory(projectCodeRoot) {
    fs.mkdirSync(projectCodeRoot, { recursive: true });
}
export function ensureProjectDataDirectory(projectId) {
    fs.mkdirSync(buildProjectDataRoot(projectId), { recursive: true });
}
export function deleteProjectDataDirectory(projectId) {
    fs.rmSync(buildProjectDataRoot(projectId), { recursive: true, force: true });
}
