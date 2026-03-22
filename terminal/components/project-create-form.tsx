"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type FieldErrors = {
	name: string;
	description: string;
	working_directory: string;
	form: string;
};

export function ProjectCreateForm() {
	const router = useRouter();
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [workingDirectory, setWorkingDirectory] = useState("");
	const [errors, setErrors] = useState<FieldErrors>({
		name: "",
		description: "",
		working_directory: "",
		form: ""
	});
	const [isPending, setIsPending] = useState(false);
	const [isBrowsing, setIsBrowsing] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const nextErrors: FieldErrors = {
			name: name.trim() ? "" : "Name field cannot be empty",
			description: description.trim() ? "" : "Description cannot be empty",
			working_directory: workingDirectory.trim()
				? ""
				: "Project path cannot be empty",
			form: ""
		};

		setErrors(nextErrors);

		if (
			nextErrors.name ||
			nextErrors.description ||
			nextErrors.working_directory
		) {
			return;
		}

		setIsPending(true);

		try {
			const response = await fetch("/api/projects", {
				method: "POST",
				headers: {
					"content-type": "application/json"
				},
				body: JSON.stringify({
					name,
					description,
					working_directory: workingDirectory
				})
			});

			if (!response.ok) {
				const body = (await response.json()) as { error?: string };
				setErrors((current) => ({
					...current,
					form: body.error ?? "Failed to create project"
				}));
				return;
			}

			await response.json();
			router.push("/");
			router.refresh();
		} catch {
			setErrors((current) => ({
				...current,
				form: "Could not create project. Try again."
			}));
		} finally {
			setIsPending(false);
		}
	}

	function clearFieldError(field: keyof Omit<FieldErrors, "form">) {
		setErrors((current) => ({
			...current,
			[field]: "",
			form: ""
		}));
	}

	async function handleBrowse() {
		setIsBrowsing(true);

		try {
			const response = await fetch("/api/system/folder-picker", {
				method: "POST"
			});

			if (!response.ok) {
				const body = (await response.json()) as { error?: string };

				if (body.error === "Folder selection was cancelled.") {
					return;
				}

				setErrors((current) => ({
					...current,
					form: body.error ?? "Could not open folder picker"
				}));
				return;
			}

			const body = (await response.json()) as { path?: string };

			if (body.path) {
				setWorkingDirectory(body.path);
				clearFieldError("working_directory");
			}
		} catch {
			setErrors((current) => ({
				...current,
				form: "Could not open folder picker"
			}));
		} finally {
			setIsBrowsing(false);
		}
	}

	return (
		<form className="project-form" onSubmit={handleSubmit} noValidate>
			<div className="project-form__field">
				<label htmlFor="project-name">Name</label>
				<input
					id="project-name"
					autoFocus
					value={name}
					onChange={(event) => {
						setName(event.target.value);
						clearFieldError("name");
					}}
					placeholder="ACME dashboard"
					aria-invalid={Boolean(errors.name)}
				/>
				{errors.name ? <p className="project-form__error">{errors.name}</p> : null}
			</div>

			<div className="project-form__field">
				<label htmlFor="project-description">Description</label>
				<input
					id="project-description"
					value={description}
					onChange={(event) => {
						setDescription(event.target.value);
						clearFieldError("description");
					}}
					placeholder="A short description about the ACME dashboard"
					aria-invalid={Boolean(errors.description)}
				/>
				{errors.description ? (
					<p className="project-form__error">{errors.description}</p>
				) : null}
			</div>

			<div className="project-form__field">
				<label htmlFor="project-folder">Project Path</label>
				<div className="project-form__path-row">
					<input
						id="project-folder"
						value={workingDirectory}
						onChange={(event) => {
							setWorkingDirectory(event.target.value);
							clearFieldError("working_directory");
						}}
						placeholder="~/Personal/Orca"
						aria-invalid={Boolean(errors.working_directory)}
					/>
						<button
							type="button"
							className="paper-button paper-button--secondary paper-button--browse"
							onClick={handleBrowse}
							disabled={isBrowsing}
						>
							{isBrowsing ? "Opening..." : "Browse"}
						</button>
					</div>
					{errors.working_directory ? (
						<p className="project-form__error">{errors.working_directory}</p>
					) : null}
			</div>

			<div className="project-form__actions">
				<button
					className="paper-button paper-button--primary"
					type="submit"
					disabled={isPending}
				>
					{isPending ? "Creating..." : "Create now"}
				</button>
				<button
					type="button"
					className="paper-button paper-button--ghost"
					onClick={() => router.push("/")}
				>
					Cancel
				</button>
			</div>

			{errors.form ? <p className="project-form__error">{errors.form}</p> : null}
		</form>
	);
}
