import os from "node:os";
import path from "node:path";
import { ProjectServiceError } from "./project.errors.js";
import type { CreateProjectInput, ProjectStatus } from "./project.types.js";

export function validateCreateInput(input: Partial<CreateProjectInput>): CreateProjectInput {
	const requiredFields: Array<keyof CreateProjectInput> = [
		"name",
		"description",
		"working_directory"
	];
	const missing = requiredFields.filter((field) => {
		const value = input[field];
		return typeof value !== "string" || value.trim() === "";
	});

	if (missing.length > 0) {
		throw new ProjectServiceError(400, `Missing required fields: ${missing.join(", ")}`);
	}

	const name = input.name as string;
	const description = input.description as string;
	const workingDirectory = input.working_directory as string;
	const trimmedWorkingDirectory = workingDirectory.trim();
	const normalizedWorkingDirectory = trimmedWorkingDirectory.startsWith("~")
		? `${os.homedir()}${trimmedWorkingDirectory.slice(1)}`
		: trimmedWorkingDirectory;

	if (!path.isAbsolute(normalizedWorkingDirectory)) {
		throw new ProjectServiceError(400, "working_directory must be an absolute path");
	}

	return {
		name: name.trim(),
		description: description.trim(),
		working_directory: normalizedWorkingDirectory
	};
}

export function parseProjectStatus(status?: string): ProjectStatus | undefined {
	if (status === undefined || status === "") {
		return undefined;
	}

	if (status !== "active" && status !== "hold") {
		throw new ProjectServiceError(400, "status must be 'active' or 'hold'");
	}

	return status;
}
