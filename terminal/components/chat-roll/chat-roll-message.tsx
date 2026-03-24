"use client";

import type { OrcaPlanConversationEntry } from "../../lib/orca";
import { MarkdownContent } from "../markdown-content";
import styles from "./chat-roll.module.css";

type ConversationEntry = OrcaPlanConversationEntry & {
	isPending?: boolean;
};

type ChatRollMessageProps = {
	entry: ConversationEntry;
	isNewest: boolean;
	messageRef: ((node: HTMLElement | null) => void) | null;
};

type ToolCallMessage = {
	toolName: string;
	input: string | null;
};

function formatTimestamp(value: string): string {
	return new Intl.DateTimeFormat(undefined, {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit"
	}).format(new Date(value));
}

function formatToolCallMessage(message: string): ToolCallMessage {
	const lines = message.split("\n");
	const firstLine = lines[0]?.trim() || "Tool Call";
	const inputIndex = lines.findIndex((line) => line.trim().toLowerCase() === "input:");
	const toolName =
		firstLine
			.replace(/^tool call\s*[:\-]?\s*/i, "")
			.replace(/^name\s*[:\-]?\s*/i, "")
			.trim() || "Unknown tool";

	if (inputIndex === -1) {
		return {
			toolName,
			input: null
		};
	}

	const input = lines.slice(inputIndex + 1).join("\n").trim();

	return {
		toolName,
		input: input || null
	};
}

function getRoleTone(from: ConversationEntry["from"]): "human" | "agent" | "tool" {
	if (from === "Human") {
		return "human";
	}

	if (from === "Tool Call") {
		return "tool";
	}

	return "agent";
}

export function ChatRollMessage({
	entry,
	isNewest,
	messageRef
}: ChatRollMessageProps) {
	const tone = getRoleTone(entry.from);
	const toolCall = tone === "tool" ? formatToolCallMessage(entry.message) : null;
	const articleClassName = [
		styles.message,
		tone === "human"
			? styles.messageHuman
			: tone === "tool"
				? styles.messageTool
				: styles.messageAgent
	].join(" ");

	return (
		<article
			className={articleClassName}
			ref={isNewest ? messageRef : null}
			aria-busy={entry.isPending ? "true" : undefined}
		>
			<div className={styles.meta}>
				<div className={styles.metaLead}>
					<span
						className={[
							styles.avatar,
							tone === "human"
								? styles.avatarHuman
								: tone === "tool"
									? styles.avatarTool
									: styles.avatarAgent
						].join(" ")}
						aria-hidden="true"
					/>
					<strong
						className={[
							styles.label,
							tone === "human"
								? styles.labelHuman
								: tone === "tool"
									? styles.labelTool
									: styles.labelAgent
						].join(" ")}
					>
						{tone === "tool" ? "TOOL CALL" : entry.from.toUpperCase()}
					</strong>
					{toolCall ? (
						<span className={styles.toolName}>{toolCall.toolName}</span>
					) : null}
				</div>
				<span
					className={[
						styles.timestamp,
						tone === "human" || tone === "tool"
							? styles.timestampMuted
							: undefined
					]
						.filter(Boolean)
						.join(" ")}
				>
					{formatTimestamp(entry.created_on)}
				</span>
			</div>

			{toolCall ? (
				toolCall.input ? (
					<details className={styles.toolDetails}>
						<summary>Show input</summary>
						<pre className={styles.toolCode}>
							<code>{toolCall.input}</code>
						</pre>
					</details>
				) : null
			) : (
				<MarkdownContent
					content={entry.message}
					className={`${styles.body} markdown-content`}
				/>
			)}
		</article>
	);
}
