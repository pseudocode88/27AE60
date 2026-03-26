import { proxyOrcaJson } from "../../../../lib/orca-proxy";

type RouteContext = {
	params: Promise<{
		id: string;
	}>;
};

export async function GET(_: Request, { params }: RouteContext) {
	const { id } = await params;
	return proxyOrcaJson(`/projects/${id}`, { method: "GET" });
}

export async function DELETE(_: Request, { params }: RouteContext) {
	const { id } = await params;
	return proxyOrcaJson(`/projects/${id}`, { method: "DELETE" });
}
