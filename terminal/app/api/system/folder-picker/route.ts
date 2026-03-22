import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextResponse } from "next/server";

const execFileAsync = promisify(execFile);

export async function POST() {
	if (process.platform !== "darwin") {
		return NextResponse.json(
			{
				error: "Native folder picker is currently available only on macOS."
			},
			{ status: 501 }
		);
	}

	try {
		const { stdout } = await execFileAsync("osascript", [
			"-e",
			'POSIX path of (choose folder with prompt "Select project folder")'
		]);

		const path = stdout.trim();

		if (!path) {
			return NextResponse.json({ error: "No folder was selected." }, { status: 400 });
		}

		return NextResponse.json({ path });
	} catch (error) {
		const message = error instanceof Error ? error.message : "Could not open folder picker";
		const wasCancelled =
			message.includes("User canceled") || message.includes("(-128)");

		return NextResponse.json(
			{
				error: wasCancelled ? "Folder selection was cancelled." : message
			},
			{ status: wasCancelled ? 400 : 500 }
		);
	}
}
