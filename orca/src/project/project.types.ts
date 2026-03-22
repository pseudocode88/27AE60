export type ProjectStatus = "active" | "hold";

export type Project = {
	id: number;
	project_id: string;
	name: string;
	description: string;
	working_directory: string;
	status: ProjectStatus;
	created_on: string;
};

export type CreateProjectInput = {
	name: string;
	description: string;
	working_directory: string;
};
