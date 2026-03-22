export type OrcaProject = {
	id: number;
	project_id: string;
	name: string;
	description: string;
	working_directory: string;
	status: "active" | "hold";
	created_on: string;
};

export type OrcaSession = {
	id: number;
	title: string;
	type: "blueprint" | "issue";
	created_on: string;
};

export type OrcaSessionMessage = {
	session_id: number;
	from: "agent" | "human";
	type: "tool call" | "typed";
	message: string;
	created_on: string;
};

export type OrcaSessionResponse = {
	session_id: number;
	response: string;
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

export async function listSessions(projectId: string): Promise<OrcaSession[]> {
	return fetchOrcaJson<OrcaSession[]>(`/projects/${projectId}/sessions`);
}

export async function getSessionMessages(
	projectId: string,
	sessionId: number
): Promise<OrcaSessionMessage[]> {
	return fetchOrcaJson<OrcaSessionMessage[]>(
		`/projects/${projectId}/sessions/${sessionId}/messages`
	);
}
