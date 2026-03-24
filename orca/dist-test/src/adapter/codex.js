import { runAdapterCli } from "./shared.js";
export function callCodex(contextMessage, options) {
    return runAdapterCli("codex", contextMessage, {
        ...options,
        args: options?.args ??
            ["exec", "--dangerously-bypass-approvals-and-sandbox", "--json", contextMessage]
    });
}
