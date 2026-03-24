import { runAdapterCli, type RunAdapterCliOptions } from "./shared.js";

export function callCodex(
	contextMessage: string,
	options?: RunAdapterCliOptions
): Promise<string> {
	return runAdapterCli("codex", contextMessage, {
		...options,
		args:
			options?.args ??
			["exec", "--dangerously-bypass-approvals-and-sandbox", "--json", contextMessage]
	});
}
