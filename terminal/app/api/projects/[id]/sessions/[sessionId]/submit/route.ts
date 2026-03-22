import { proxyOrcaJson } from "../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		sessionId: string;
	}>;
};

export async function POST(request: Request, { params }: RouteContext) {
	const { id, sessionId } = await params;
	return proxyOrcaJson(`/projects/${id}/sessions/${sessionId}/submit`, {
		method: "POST",
		body: await request.text()
	});
}
