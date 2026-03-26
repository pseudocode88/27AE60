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
	tickets?: string;
	assignee?: string;
	reviewer?: string;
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

export type OrcaPlanSessionToolCall = {
	name: string;
	input: Record<string, unknown>;
	output: Record<string, unknown>;
};

export type OrcaPlanSessionResponse = {
	plan_id: string;
	message: string;
	from: "Jarred";
	tool_calls: OrcaPlanSessionToolCall[];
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
	let response: Response;

	try {
		response = await fetch(buildUrl(path), {
			...init,
			cache: "no-store",
			headers: {
				"content-type": "application/json",
				...(init?.headers ?? {})
			}
		});
	} catch (error) {
		if (error instanceof Error) {
			throw new Error(`Could not reach Orca: ${error.message}`);
		}

		throw new Error("Could not reach Orca");
	}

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

export async function listProjects(
	status?: OrcaProject["status"]
): Promise<OrcaProject[]> {
	const search = status ? `?status=${status}` : "";
	return fetchOrcaJson<OrcaProject[]>(`/projects${search}`);
}

export async function getProject(projectId: string): Promise<OrcaProject> {
	return fetchOrcaJson<OrcaProject>(`/projects/${projectId}`);
}

export async function listPlans(projectId: string): Promise<OrcaPlan[]> {
	return fetchOrcaJson<OrcaPlan[]>(`/projects/${projectId}/plans`);
}

export async function getPlan(
	projectId: string,
	planId: string
): Promise<OrcaPlan> {
	const plans = await listPlans(projectId);
	const plan = plans.find((entry) => entry.plan_id === planId);

	if (!plan) {
		throw new Error("Plan not found");
	}

	return plan;
}

export async function getPlanDocument(
	projectId: string,
	planId: string
): Promise<OrcaPlanDocument> {
	return fetchOrcaJson<OrcaPlanDocument>(
		`/projects/${projectId}/plans/${planId}/document`
	);
}

export async function getPlanConversation(
	projectId: string,
	planId: string,
	sort: "asc" | "desc" = "asc"
): Promise<OrcaPlanConversationEntry[]> {
	return fetchOrcaJson<OrcaPlanConversationEntry[]>(
		`/projects/${projectId}/plans/${planId}/conversation?sort=${sort}`
	);
}
