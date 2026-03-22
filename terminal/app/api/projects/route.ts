import { proxyOrcaJson } from "../../../lib/orca-proxy";

export async function GET() {
	return proxyOrcaJson("/projects", { method: "GET" });
}

export async function POST(request: Request) {
	return proxyOrcaJson("/projects", {
		method: "POST",
		body: await request.text()
	});
}
