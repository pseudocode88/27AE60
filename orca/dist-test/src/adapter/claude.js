import { runAdapterCli } from "./shared.js";
export function callClaude(contextMessage, options) {
    return runAdapterCli("claude", contextMessage, {
        ...options,
        args: options?.args ?? ["--dangerously-skip-permissions", "-p", contextMessage]
    });
}
