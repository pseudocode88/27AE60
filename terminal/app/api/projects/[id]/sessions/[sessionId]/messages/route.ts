import { proxyOrcaJson } from "../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		sessionId: string;
	}>;
};

export async function GET(_: Request, { params }: RouteContext) {
	const { id, sessionId } = await params;
	return proxyOrcaJson(`/projects/${id}/sessions/${sessionId}/messages`, {
		method: "GET"
	});
}
