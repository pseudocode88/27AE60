"use client";

import { useEffect, useRef } from "react";
import type { OrcaPlanConversationEntry } from "../../lib/orca";
import { ChatRollInput } from "./chat-roll-input";
import { ChatRollMessage } from "./chat-roll-message";
import styles from "./chat-roll.module.css";

type ConversationEntry = OrcaPlanConversationEntry & {
	isPending?: boolean;
};

type ChatRollProps = {
	conversation: ConversationEntry[];
	message: string;
	isSending: boolean;
	sessionError: string | null;
	onMessageChange: (value: string) => void;
	onSendMessage: () => void;
};

export function ChatRoll({
	conversation,
	message,
	isSending,
	sessionError,
	onMessageChange,
	onSendMessage
}: ChatRollProps) {
	const newestMessageRef = useRef<HTMLElement | null>(null);

	useEffect(() => {
		const element = newestMessageRef.current;
		if (!element) {
			return;
		}

		element.scrollIntoView({
			block: "start",
			behavior: "smooth"
		});
	}, [conversation]);

	return (
		<section className={styles.chatRoll} aria-label="Planning session">
			<div className={styles.messages}>
				{conversation.length === 0 ? (
					<div className={styles.empty}>
						Start the first planning turn to build the document.
					</div>
				) : (
					conversation.map((entry, index) => (
						<ChatRollMessage
							key={entry.id}
							entry={entry}
							isNewest={index === conversation.length - 1}
							messageRef={(node) => {
								newestMessageRef.current = node;
							}}
						/>
					))
				)}
			</div>

			<ChatRollInput
				value={message}
				isSending={isSending}
				sessionError={sessionError}
				onChange={onMessageChange}
				onSend={onSendMessage}
			/>
		</section>
	);
}
