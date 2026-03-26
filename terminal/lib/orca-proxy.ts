import { NextResponse } from "next/server";

function getOrcaBaseUrl(): string {
	return process.env.ORCA_URL?.trim() || "http://127.0.0.1:3000";
}

function buildUrl(path: string): string {
	return `${getOrcaBaseUrl()}${path}`;
}

export async function proxyOrcaJson(path: string, init?: RequestInit): Promise<NextResponse> {
	try {
		const response = await fetch(buildUrl(path), {
			...init,
			headers: {
				"content-type": "application/json",
				...(init?.headers ?? {})
			},
			cache: "no-store"
		});

		const text = await response.text();

		return new NextResponse(text, {
			status: response.status,
			headers: {
				"content-type": response.headers.get("content-type") ?? "application/json"
			}
		});
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Could not reach Orca";

		return NextResponse.json(
			{
				error: message
			},
			{ status: 503 }
		);
	}
}
