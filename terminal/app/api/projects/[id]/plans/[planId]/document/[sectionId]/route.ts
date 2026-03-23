import { proxyOrcaJson } from "../../../../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
		planId: string;
		sectionId: string;
	}>;
};

export async function GET(_: Request, { params }: RouteContext) {
	const { id, planId, sectionId } = await params;
	return proxyOrcaJson(`/projects/${id}/plans/${planId}/document/${sectionId}`, {
		method: "GET"
	});
}
