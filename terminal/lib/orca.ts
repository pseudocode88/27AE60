export type OrcaProject = {
	id: number;
	project_id: string;
	name: string;
	description: string;
	working_directory: string;
	status: "active" | "hold";
	created_on: string;
};

export type OrcaPlanStatus = "draft" | "plan approved" | "ready for dev";

export type OrcaPlan = {
	id: number;
	plan_id: string;
	name: string;
	status: OrcaPlanStatus;
	created_on: string;
	modified_on: string;
};

export type OrcaPlanDocument = {
	id: number;
	plan_id: number;
	goal: string;
	scope: string;
	features: string;
	technical: string;
	acceptance: string;
	supersedes: number | null;
};

export type OrcaPlanSectionId =
	| "goal"
	| "scope"
	| "features"
	| "technical"
	| "acceptance";

export type OrcaPlanSection = {
	plan_id: string;
	section_id: OrcaPlanSectionId;
	content: string;
};

export type OrcaPlanConversationEntry = {
	id: number;
	plan_id: number;
	message: string;
	from: "Human" | "Jarred" | "Tool Call";
	created_on: string;
};

type OrcaErrorBody = {
	error?: string;
};

function getOrcaBaseUrl(): string {
	return process.env.ORCA_URL?.trim() || "http://127.0.0.1:3000";
}

function buildUrl(path: string): string {
	return `${getOrcaBaseUrl()}${path}`;
}

async function fetchOrcaJson<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(buildUrl(path), {
		...init,
		cache: "no-store",
		headers: {
			"content-type": "application/json",
			...(init?.headers ?? {})
		}
	});

	if (!response.ok) {
		let message = `Orca request failed: ${response.status}`;

		try {
			const body = (await response.json()) as OrcaErrorBody;
			if (body.error) {
				message = body.error;
			}
		} catch {
			// Ignore body parsing errors and keep the generic message.
		}

		throw new Error(message);
	}

	return (await response.json()) as T;
}

export async function listProjects(): Promise<OrcaProject[]> {
	return fetchOrcaJson<OrcaProject[]>("/projects");
}

export async function getProject(projectId: string): Promise<OrcaProject> {
	return fetchOrcaJson<OrcaProject>(`/projects/${projectId}`);
}

export async function listPlans(projectId: string): Promise<OrcaPlan[]> {
	return fetchOrcaJson<OrcaPlan[]>(`/projects/${projectId}/plans`);
}
