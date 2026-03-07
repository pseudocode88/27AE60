import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getConfig } from "../config.js";
import { withOrcaDb } from "../db.js";
import type { CreateProjectInput, Project, ProjectStatus } from "./project.types.js";

class ProjectServiceError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

function sanitizeNamePart(value: string): string {
  return value.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function toProjectFolderName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "project";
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

function generateProjectId(name: string): string {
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

function validateCreateInput(input: Partial<CreateProjectInput>): CreateProjectInput {
	const requiredFields: Array<keyof CreateProjectInput> = ["name", "description", "folder"];
	const missing = requiredFields.filter((field) => {
		const value = input[field];
		return typeof value !== "string" || value.trim() === "";
	});

	if (missing.length > 0) {
		throw new ProjectServiceError(400, `Missing required fields: ${missing.join(", ")}`);
	}

  const name = input.name as string;
  const description = input.description as string;
  const folder = input.folder as string;
  const trimmedFolder = folder.trim();
  const normalizedFolder = trimmedFolder.startsWith("~")
    ? `${os.homedir()}${trimmedFolder.slice(1)}`
    : trimmedFolder;

	if (!path.isAbsolute(normalizedFolder)) {
		throw new ProjectServiceError(400, "folder must be an absolute path");
	}

	return {
		name: name.trim(),
		description: description.trim(),
		folder: normalizedFolder
	};
}

export function createProject(rawInput: Partial<CreateProjectInput>): Project {
  const input = validateCreateInput(rawInput);
  const projectId = generateProjectId(input.name);
  const createdOn = new Date().toISOString();
  const projectCodeRoot = path.join(input.folder, toProjectFolderName(input.name));

  const inserted = withOrcaDb((db) => {
    const result = db
			.prepare(
				`
        INSERT INTO project_index (project_id, name, description, folder, status, created_on)
        VALUES (?, ?, ?, ?, 'active', ?)
        `
      )
      .run(projectId, input.name, input.description, projectCodeRoot, createdOn);

		return db
			.prepare(
				`
        SELECT id, project_id, name, description, folder, status, created_on
        FROM project_index
        WHERE id = ?
        `
			)
			.get(result.lastInsertRowid) as Project;
	});

	try {
		const { dataDir } = getConfig();
		const orcaProjectDir = path.join(dataDir, inserted.project_id);
    const ticketsDir = path.join(orcaProjectDir, "tickets");
    const ticketDbPath = path.join(orcaProjectDir, "ticket.db");

    fs.mkdirSync(projectCodeRoot, { recursive: true });
		fs.mkdirSync(ticketsDir, { recursive: true });

		if (!fs.existsSync(ticketDbPath)) {
			fs.closeSync(fs.openSync(ticketDbPath, "w"));
		}

		return inserted;
	} catch (error) {
		withOrcaDb((db) => {
			db.prepare("DELETE FROM project_index WHERE project_id = ?").run(projectId);
		});

		throw error;
	}
}

export function listProjects(status?: string): Project[] {
	return withOrcaDb((db) => {
		if (status === undefined || status === "") {
			return db
				.prepare(
					`
          SELECT id, project_id, name, description, folder, status, created_on
          FROM project_index
          ORDER BY id ASC
          `
				)
				.all() as Project[];
		}

		if (status !== "active" && status !== "hold") {
			throw new ProjectServiceError(400, "status must be 'active' or 'hold'");
		}

		return db
			.prepare(
				`
        SELECT id, project_id, name, description, folder, status, created_on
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
        SELECT id, project_id, name, description, folder, status, created_on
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

export function deleteProjectByProjectId(projectId: string): { project_id: string; deleted: true } {
	const normalizedProjectId = projectId.toUpperCase();
	const project = withOrcaDb((db) =>
		db
			.prepare("SELECT project_id FROM project_index WHERE project_id = ? LIMIT 1")
			.get(normalizedProjectId)
	);

	if (!project) {
		throw new ProjectServiceError(404, "Project not found");
	}

	const { dataDir } = getConfig();
	const orcaProjectDir = path.join(dataDir, normalizedProjectId);
	fs.rmSync(orcaProjectDir, { recursive: true, force: true });

	const result = withOrcaDb((db) =>
		db.prepare("DELETE FROM project_index WHERE project_id = ?").run(normalizedProjectId)
	);

	if (result.changes === 0) {
		throw new ProjectServiceError(404, "Project not found");
	}

	return { project_id: normalizedProjectId, deleted: true };
}

export function toHttpError(error: unknown): { status: number; message: string } {
	if (error instanceof ProjectServiceError) {
		return { status: error.status, message: error.message };
	}

	return { status: 500, message: "Internal server error" };
}

export function isProjectStatus(value: string): value is ProjectStatus {
	return value === "active" || value === "hold";
}
