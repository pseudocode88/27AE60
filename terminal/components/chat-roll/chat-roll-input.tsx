"use client";

import { useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { Button } from "../button";
import styles from "./chat-roll.module.css";

type ChatRollInputProps = {
	value: string;
	isSending: boolean;
	sessionError: string | null;
	onChange: (value: string) => void;
	onSend: () => void;
};

export function ChatRollInput({
	value,
	isSending,
	sessionError,
	onChange,
	onSend
}: ChatRollInputProps) {
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const isDisabled = value.trim().length === 0 || isSending;

	useEffect(() => {
		const textarea = textareaRef.current;
		if (!textarea) {
			return;
		}

		textarea.style.height = "0px";
		textarea.style.height = `${Math.max(textarea.scrollHeight, 96)}px`;
	}, [value]);

	useEffect(() => {
		const textarea = textareaRef.current;
		if (!textarea) {
			return;
		}

		const frameId = window.requestAnimationFrame(() => {
			textarea.focus({ preventScroll: true });
		});

		return () => window.cancelAnimationFrame(frameId);
	}, [isSending]);

	return (
		<div className={styles.inputWrapper}>
			<label className="sr-only" htmlFor="plan-session-message">
				Message Jarred
			</label>
			<div className={styles.inputField}>
				<textarea
					id="plan-session-message"
					ref={textareaRef}
					className={styles.textarea}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					onKeyDown={(event) => {
						if (
							event.key === "Enter" &&
							(event.metaKey || event.ctrlKey) &&
							!isSending
						) {
							event.preventDefault();
							onSend();
						}
					}}
					placeholder="Let's start brainstorming...."
					readOnly={isSending}
					aria-busy={isSending}
					rows={5}
				/>

				<div className={styles.inputFooter}>
					{sessionError ? (
						<p className={styles.error}>{sessionError}</p>
					) : (
						<span className={styles.hint}>Press cmd + enter to submit</span>
					)}

					<Button
						type="button"
						variant="primary"
						size="md"
						iconOnly
						className={styles.sendButton}
						onMouseDown={(event) => {
							event.preventDefault();
						}}
						onClick={onSend}
						disabled={isDisabled}
						isLoading={isSending}
						aria-label={isSending ? "Awaiting response" : "Send message"}
					>
						<Send size={16} strokeWidth={2.2} aria-hidden="true" />
					</Button>
				</div>
			</div>
		</div>
	);
}
