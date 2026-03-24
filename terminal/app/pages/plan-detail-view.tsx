"use client";

import { useState } from "react";
import type {
	OrcaPlan,
	OrcaPlanConversationEntry,
	OrcaPlanDocument
} from "../../lib/orca";
import { ChatRoll } from "../../components/chat-roll";
import { PlanDocumentPattern } from "../../patterns/plan-document";

type PlanDetailViewProps = {
	projectId: string;
	plan: OrcaPlan;
	initialDocument: OrcaPlanDocument;
	initialConversation: OrcaPlanConversationEntry[];
};

type ConversationEntry = OrcaPlanConversationEntry & {
	isPending?: boolean;
};

async function readJsonOrThrow<T>(response: Response): Promise<T> {
	if (!response.ok) {
		let message = `Request failed with status ${response.status}`;

		try {
			const body = (await response.json()) as { error?: string };
			if (body.error) {
				message = body.error;
			}
		} catch {
			// Keep the generic error message.
		}

		throw new Error(message);
	}

	return (await response.json()) as T;
}

export function PlanDetailView({
	projectId,
	plan,
	initialDocument,
	initialConversation
}: PlanDetailViewProps) {
	const [document, setDocument] = useState(initialDocument);
	const [conversation, setConversation] =
		useState<ConversationEntry[]>(initialConversation);
	const [message, setMessage] = useState("");
	const [sessionError, setSessionError] = useState<string | null>(null);
	const [isSending, setIsSending] = useState(false);

	const refreshPlanData = async () => {
		const [documentResponse, conversationResponse] = await Promise.all([
			fetch(`/api/projects/${projectId}/plans/${plan.plan_id}/document`),
			fetch(`/api/projects/${projectId}/plans/${plan.plan_id}/conversation?sort=asc`)
		]);
		const [nextDocument, nextConversation] = await Promise.all([
			readJsonOrThrow<OrcaPlanDocument>(documentResponse),
			readJsonOrThrow<OrcaPlanConversationEntry[]>(conversationResponse)
		]);

		setDocument(nextDocument);
		setConversation(nextConversation);
	};

	const handleSendMessage = async () => {
		const trimmed = message.trim();
		if (!trimmed || isSending) {
			return;
		}

		const optimisticMessage: ConversationEntry = {
			id: Number.MIN_SAFE_INTEGER + Date.now(),
			plan_id: 0,
			message: trimmed,
			from: "Human",
			created_on: new Date().toISOString(),
			isPending: true
		};

		setConversation((current) => [...current, optimisticMessage]);
		setMessage("");
		setIsSending(true);
		setSessionError(null);

		try {
			const response = await fetch(
				`/api/projects/${projectId}/plans/${plan.plan_id}/session`,
				{
					method: "POST",
					headers: {
						"content-type": "application/json"
					},
					body: JSON.stringify({ message: trimmed })
				}
			);

			await readJsonOrThrow(response);
			await refreshPlanData();
		} catch (error) {
			setConversation((current) =>
				current.filter((entry) => entry.id !== optimisticMessage.id)
			);
			setSessionError(
				error instanceof Error ? error.message : "Could not run planning session."
			);
		} finally {
			setIsSending(false);
		}
	};

	return (
		<section className="plan-detail">
			<div className="plan-detail__body">
				<PlanDocumentPattern
					projectId={projectId}
					plan={plan}
					document={document}
				/>

				<ChatRoll
					conversation={conversation}
					message={message}
					isSending={isSending}
					sessionError={sessionError}
					onMessageChange={setMessage}
					onSendMessage={() => void handleSendMessage()}
				/>
			</div>
		</section>
	);
}
