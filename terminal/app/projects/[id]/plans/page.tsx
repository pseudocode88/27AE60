import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ProjectShell } from "../../../pages/project-shell";
import { getPlanDocument, getProject, listPlans } from "../../../../lib/orca";
import { ButtonLink } from "../../../../components/button";
import {
	getPlanStatusClassName,
	getPlanStatusLabel,
	type PlanStatus
} from "../../../../lib/plans";

export const dynamic = "force-dynamic";

type PlansPageProps = {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ status?: string }>;
};

const FILTERS: Array<{ key: "all" | PlanStatus; label: string }> = [
	{ key: "all", label: "All" },
	{ key: "draft", label: "Draft" },
	{ key: "plan approved", label: "Plan approved" },
	{ key: "ready for dev", label: "Ready for dev" }
];

export default async function PlansPage({
	params,
	searchParams
}: PlansPageProps) {
	const [{ id }, { status }] = await Promise.all([params, searchParams]);

	try {
		const [project, plans] = await Promise.all([
			getProject(id),
			listPlans(id)
		]);
		const activeFilter =
			status === "draft" ||
			status === "plan approved" ||
			status === "ready for dev"
				? status
				: "all";
		const visiblePlans =
			activeFilter === "all"
				? plans
				: plans.filter((plan) => plan.status === activeFilter);
		const visiblePlansWithGoals = await Promise.all(
			visiblePlans.map(async (plan) => {
				try {
					const document = await getPlanDocument(id, plan.plan_id);
					return {
						...plan,
						goal: document.goal
					};
				} catch {
					return {
						...plan,
						goal: ""
					};
				}
			})
		);

		return (
			<ProjectShell project={project} activeSection="plans">
				<section className="project-content__header">
					<div className="paper-header__copy">
						<h2>Plans</h2>
						<p>List of all projects connect with Orca</p>
					</div>
					<ButtonLink href={`/projects/${project.project_id}/plans/create`}>
						Create
					</ButtonLink>
				</section>

				<nav className="plan-filters" aria-label="Plan filters">
					{FILTERS.map((filter) => {
						const isActive = filter.key === activeFilter;
						const href =
							filter.key === "all"
								? `/projects/${project.project_id}/plans`
								: `/projects/${project.project_id}/plans?status=${filter.key}`;

						return (
							<Link
								key={filter.key}
								href={href}
								className={isActive ? "is-active" : undefined}
								aria-current={isActive ? "page" : undefined}
							>
								{filter.label}
							</Link>
						);
					})}
				</nav>

				<section className="plan-list" aria-live="polite">
					{visiblePlans.length === 0 ? (
						<article className="plan-empty-state">
							<h3>No plans yet</h3>
							<p>Create your first development plan</p>
						</article>
					) : (
						visiblePlansWithGoals.map((plan) => (
							<Link
								key={plan.id}
								href={`/projects/${project.project_id}/plans/${plan.plan_id}`}
								className="plan-row"
							>
								<div className="plan-row__content">
									<strong>{plan.plan_id}</strong>
									<div className="plan-row__text">
										<span className="plan-row__name">{plan.name}</span>
										{plan.goal?.trim() ? (
											<p className="plan-row__goal">{plan.goal}</p>
										) : null}
									</div>
								</div>
								<div className="plan-row__meta">
									<em
										className={`plan-status plan-status--${getPlanStatusClassName(plan.status)}`}
									>
										{getPlanStatusLabel(plan.status)}
									</em>
								</div>
								<span className="project-card__chevron" aria-hidden="true">
									<ChevronRight size={24} strokeWidth={2} />
								</span>
							</Link>
						))
					)}
				</section>
			</ProjectShell>
		);
	} catch (error) {
		return (
			<main className="paper-page">
				<section className="paper-shell">
					<article className="project-card project-card--empty">
						<div className="project-card__content">
							<h2>Project plans are unavailable</h2>
							<p>
								{error instanceof Error
									? error.message
									: "Could not load project plans right now."}
							</p>
						</div>
					</article>
				</section>
			</main>
		);
	}
}
