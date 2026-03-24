import { proxyOrcaJson } from "../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		planId: string;
	}>;
};

export async function POST(request: Request, { params }: RouteContext) {
	const { id, planId } = await params;
	return proxyOrcaJson(`/projects/${id}/plans/${planId}/session`, {
		method: "POST",
		body: await request.text()
	});
}
