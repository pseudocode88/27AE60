import { proxyOrcaJson } from "../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		planId: string;
	}>;
};

export async function GET(request: Request, { params }: RouteContext) {
	const { id, planId } = await params;
	const { search } = new URL(request.url);
	return proxyOrcaJson(`/projects/${id}/plans/${planId}/conversation${search}`, {
		method: "GET"
	});
}
