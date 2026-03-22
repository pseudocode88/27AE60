import { withOrcaDb } from "../db.js";
import { ProjectServiceError } from "./project.errors.js";
import type { Project, ProjectStatus } from "./project.types.js";

function sanitizeNamePart(value: string): string {
	return value.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function buildBaseProjectId(name: string): string {
	const words = name
		.trim()
		.split(/\s+/)
		.map(sanitizeNamePart)
		.filter(Boolean);

	if (words.length >= 2) {
		const first = words[0].slice(0, 3).padEnd(3, "X");
		const second = words[1].slice(0, 3).padEnd(3, "X");
		return `${first}${second}`;
	}

	const single = (words[0] ?? "PROJECT").slice(0, 6);
	return single.padEnd(6, "X");
}

export function generateProjectId(name: string): string {
	return withOrcaDb((db) => {
		const base = buildBaseProjectId(name);

		const exists = (projectId: string): boolean => {
			const row = db
				.prepare("SELECT 1 FROM project_index WHERE project_id = ? LIMIT 1")
				.get(projectId);
			return Boolean(row);
		};

		if (!exists(base)) {
			return base;
		}

		const prefix = base.slice(0, 5);

		for (let suffix = 2; suffix <= 9; suffix += 1) {
			const candidate = `${prefix}${suffix}`;

			if (!exists(candidate)) {
				return candidate;
			}
		}

		throw new ProjectServiceError(
			409,
			`Could not generate a unique project_id for '${name}'. Try a different name.`
		);
	});
}

export function insertProject(input: {
	projectId: string;
	name: string;
	description: string;
	workingDirectory: string;
	createdOn: string;
}): Project {
	return withOrcaDb((db) => {
		const result = db
			.prepare(
				`
        INSERT INTO project_index (project_id, name, description, working_directory, status, created_on)
        VALUES (?, ?, ?, ?, 'active', ?)
        `
			)
			.run(
				input.projectId,
				input.name,
				input.description,
				input.workingDirectory,
				input.createdOn
			);

		return db
			.prepare(
				`
        SELECT id, project_id, name, description, working_directory, status, created_on
        FROM project_index
        WHERE id = ?
        `
			)
			.get(result.lastInsertRowid) as Project;
	});
}

export function deleteProject(projectId: string): void {
	withOrcaDb((db) => {
		db.prepare("DELETE FROM project_index WHERE project_id = ?").run(projectId);
	});
}

export function listProjectRows(status?: ProjectStatus): Project[] {
	return withOrcaDb((db) => {
		if (status === undefined) {
			return db
				.prepare(
					`
          SELECT id, project_id, name, description, working_directory, status, created_on
          FROM project_index
          ORDER BY id ASC
          `
				)
				.all() as Project[];
		}

		return db
			.prepare(
				`
        SELECT id, project_id, name, description, working_directory, status, created_on
        FROM project_index
        WHERE status = ?
        ORDER BY id ASC
        `
			)
			.all(status) as Project[];
	});
}

export function getProjectByProjectId(projectId: string): Project {
	return withOrcaDb((db) => {
		const project = db
			.prepare(
				`
        SELECT id, project_id, name, description, working_directory, status, created_on
        FROM project_index
        WHERE project_id = ?
        LIMIT 1
        `
			)
			.get(projectId.toUpperCase()) as Project | undefined;

		if (!project) {
			throw new ProjectServiceError(404, "Project not found");
		}

		return project;
	});
}

export function ensureProjectExists(projectId: string): void {
	const project = withOrcaDb((db) =>
		db
			.prepare("SELECT project_id FROM project_index WHERE project_id = ? LIMIT 1")
			.get(projectId)
	);

	if (!project) {
		throw new ProjectServiceError(404, "Project not found");
	}
}

export function deleteProjectByProjectId(projectId: string): number {
	return withOrcaDb((db) =>
		db.prepare("DELETE FROM project_index WHERE project_id = ?").run(projectId).changes
	);
}
