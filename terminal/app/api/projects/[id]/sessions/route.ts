import { proxyOrcaJson } from "../../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
	}>;
};

export async function GET(_: Request, { params }: RouteContext) {
	const { id } = await params;
	return proxyOrcaJson(`/projects/${id}/sessions`, { method: "GET" });
}

export async function POST(request: Request, { params }: RouteContext) {
	const { id } = await params;
	return proxyOrcaJson(`/projects/${id}/sessions`, {
		method: "POST",
		body: await request.text()
	});
}
