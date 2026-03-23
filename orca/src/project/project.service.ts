import type { CreateProjectInput, Project, ProjectStatus } from "./project.types.js";
import { ProjectServiceError, toHttpError } from "./project.errors.js";
import {
	buildProjectCodeRoot,
	deleteProjectDataDirectory,
	ensureProjectDataDirectory,
	ensureProjectDirectory
} from "./project.filesystem.js";
import { ensurePlansDb } from "../plan/plan.db.js";
import {
	deleteProject,
	deleteProjectByProjectId as deleteProjectRowByProjectId,
	ensureProjectExists,
	generateProjectId,
	getProjectByProjectId as getProjectRowByProjectId,
	insertProject,
	listProjectRows
} from "./project.repository.js";
import { parseProjectStatus, validateCreateInput } from "./project.validation.js";

export { toHttpError } from "./project.errors.js";

export function createProject(rawInput: Partial<CreateProjectInput>): Project {
	const input = validateCreateInput(rawInput);
	const projectId = generateProjectId(input.name);
	const createdOn = new Date().toISOString();
	const projectCodeRoot = buildProjectCodeRoot(input.working_directory, input.name);

	const inserted = insertProject({
		projectId,
		name: input.name,
		description: input.description,
		workingDirectory: projectCodeRoot,
		createdOn
	});

	try {
		ensureProjectDirectory(projectCodeRoot);
		ensureProjectDataDirectory(projectId);
		ensurePlansDb(projectId);
		return inserted;
	} catch (error) {
		deleteProject(projectId);

		throw error;
	}
}

export function listProjects(status?: string): Project[] {
	return listProjectRows(parseProjectStatus(status));
}

export function getProjectByProjectId(projectId: string): Project {
	return getProjectRowByProjectId(projectId);
}

export function deleteProjectByProjectId(projectId: string): { project_id: string; deleted: true } {
	const normalizedProjectId = projectId.toUpperCase();
	ensureProjectExists(normalizedProjectId);
	deleteProjectDataDirectory(normalizedProjectId);
	const deletedCount = deleteProjectRowByProjectId(normalizedProjectId);

	if (deletedCount === 0) {
		throw new ProjectServiceError(404, "Project not found");
	}

	return { project_id: normalizedProjectId, deleted: true };
}

export function isProjectStatus(value: string): value is ProjectStatus {
	return value === "active" || value === "hold";
}
