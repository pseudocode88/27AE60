"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type PlanCreateFormProps = {
	projectId: string;
};

export function PlanCreateForm({ projectId }: PlanCreateFormProps) {
	const router = useRouter();
	const [name, setName] = useState("");
	const [error, setError] = useState("");
	const [isPending, setIsPending] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!name.trim()) {
			setError("Plan name cannot be empty");
			return;
		}

		setIsPending(true);
		setError("");

		try {
			const response = await fetch(`/api/projects/${projectId}/plans`, {
				method: "POST",
				headers: {
					"content-type": "application/json"
				},
				body: JSON.stringify({
					name: name.trim()
				})
			});

			if (!response.ok) {
				const body = (await response.json()) as { error?: string };
				setError(body.error ?? "Failed to create plan");
				return;
			}

			router.push(`/projects/${projectId}/plans`);
			router.refresh();
		} catch {
			setError("Could not create plan. Try again.");
		} finally {
			setIsPending(false);
		}
	}

	return (
		<form className="plan-form" onSubmit={handleSubmit} noValidate>
			<div className="plan-form__field">
				<input
					aria-label="Plan name"
					autoFocus
					value={name}
					onChange={(event) => {
						setName(event.target.value);
						if (error) {
							setError("");
						}
					}}
					placeholder="ACME dashboard"
					aria-invalid={Boolean(error)}
				/>
			</div>

			<div className="plan-form__actions">
				<button
					className="paper-button paper-button--primary"
					type="submit"
					disabled={isPending}
				>
					{isPending ? "Creating..." : "Create now"}
				</button>
				<button
					type="button"
					className="paper-button paper-button--nude"
					onClick={() => router.push(`/projects/${projectId}/plans`)}
				>
					Cancel
				</button>
			</div>

			{error ? <p className="project-form__error">{error}</p> : null}
		</form>
	);
}
