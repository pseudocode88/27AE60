"use client";

import Link from "next/link";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import type { OrcaPlan, OrcaPlanDocument } from "../../lib/orca";
import { getPlanStatusClassName, getPlanStatusLabel } from "../../lib/plans";
import { MarkdownContent } from "../../components/markdown-content";
import styles from "./plan-document.module.css";

type PlanDocumentPatternProps = {
	projectId: string;
	plan: OrcaPlan;
	document: OrcaPlanDocument;
};

function cx(...values: Array<string | false | null | undefined>) {
	return values.filter(Boolean).join(" ");
}

function getPlanSections(document: OrcaPlanDocument): Array<[string, string]> {
	const sections: Array<[string, string]> = [
		["Goal", document.goal],
		["Scope", document.scope],
		["Features", document.features],
		["Technical", document.technical],
		["Acceptance", document.acceptance],
		["Tickets", document.tickets ?? ""]
	];

	return sections.filter(([, content]) => content.trim().length > 0);
}

function buildPlanBody(document: OrcaPlanDocument): string {
	const populatedSections = getPlanSections(document);

	if (populatedSections.length === 0) {
		return "";
	}

	return populatedSections
		.map(([title, content]) => `## ${title}\n${content.trim()}`)
		.concat(
			document.assignee?.trim()
				? [`## Assignee\n${document.assignee.trim()}`]
				: [],
			document.reviewer?.trim()
				? [`## Reviewer\n${document.reviewer.trim()}`]
				: [],
			document.supersedes !== null
				? [`## Supersedes\nPL${document.supersedes}`]
				: []
		)
		.join("\n\n");
}

function formatCreatedOn(value: string): string {
	const date = new Date(value);

	if (Number.isNaN(date.getTime())) {
		return "created on unknown date";
	}

	const formatted = new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric"
	}).format(date);

	return `created on ${formatted.toUpperCase()}`;
}

function getStatusClassName(status: OrcaPlan["status"]): string {
	switch (getPlanStatusClassName(status)) {
		case "plan-approved":
			return styles.statusPlanApproved;
		case "ready-for-dev":
			return styles.statusReadyForDev;
		default:
			return styles.statusDraft;
	}
}

export function PlanDocumentPattern({
	projectId,
	plan,
	document
}: PlanDocumentPatternProps) {
	const planBody = buildPlanBody(document);
	const hasDocumentContent = planBody.length > 0;

	return (
		<section className={styles.wrapper} aria-label={`Plan ${plan.name}`}>
			<div className={styles.scrollArea}>
				<div
					className={cx(
						styles.document,
						!hasDocumentContent && styles.documentEmpty
					)}
				>
					<header className={styles.header}>
						<Link
							href={`/projects/${projectId}/plans`}
							className={styles.navigation}
							aria-label="Back to plans"
						>
							<ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
							<span>Plans</span>
						</Link>

						<h1 className={styles.title}>{plan.name}</h1>

						<div className={styles.metadata}>
							<span
								className={cx(styles.status, getStatusClassName(plan.status))}
							>
								{getPlanStatusLabel(plan.status)}
							</span>
							<span className={styles.delimiter} aria-hidden="true">
								•
							</span>
							<span>{formatCreatedOn(plan.created_on)}</span>
							<span className={styles.delimiter} aria-hidden="true">
								•
							</span>
							<div className={styles.actions}>
								<button
									type="button"
									className={styles.actionButton}
									disabled
									aria-label="Edit plan"
									title="Edit is not available in the current API."
								>
									<Pencil size={16} strokeWidth={1.5} aria-hidden="true" />
								</button>
								<button
									type="button"
									className={styles.actionButton}
									disabled
									aria-label="Delete plan"
									title="Delete is not available in the current API."
								>
									<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
								</button>
							</div>
						</div>
					</header>

					{hasDocumentContent ? (
						<MarkdownContent
							content={planBody}
							className={`${styles.markdownContent} markdown-content`}
						/>
					) : (
						<p className={styles.emptyState}>
							Still brainstorming; once the plan started to getting shape and as
							each sections gets approval it will show here in formatted
							markdown
						</p>
					)}
				</div>
			</div>
		</section>
	);
}
