import { runAdapterCli, type RunAdapterCliOptions } from "./shared.js";

export function callClaude(
	contextMessage: string,
	options?: RunAdapterCliOptions
): Promise<string> {
	return runAdapterCli("claude", contextMessage, {
		...options,
		args: options?.args ?? ["--dangerously-skip-permissions", "-p", contextMessage]
	});
}
