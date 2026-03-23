import { proxyOrcaJson } from "../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		planId: string;
	}>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
	const { id, planId } = await params;
	return proxyOrcaJson(`/projects/${id}/plans/${planId}/status`, {
		method: "PATCH",
		body: await request.text()
	});
}
