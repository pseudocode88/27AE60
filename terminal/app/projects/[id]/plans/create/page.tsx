import { PlanCreateForm } from "../../../../../components/plan-create-form";
import { ProjectShell } from "../../../../../components/project-shell";
import { getProject } from "../../../../../lib/orca";

export const dynamic = "force-dynamic";

type CreatePlanPageProps = {
	params: Promise<{ id: string }>;
};

export default async function CreatePlanPage({
	params
}: CreatePlanPageProps) {
	const { id } = await params;

	try {
		const project = await getProject(id);

		return (
			<ProjectShell project={project} activeSection="plans">
				<section className="project-content__header project-content__header--stacked">
					<div className="paper-header__copy">
						<h2>Create Plan</h2>
						<p>{`Let's create a development plan for ${project.name}`}</p>
					</div>
				</section>

				<PlanCreateForm projectId={project.project_id} />
			</ProjectShell>
		);
	} catch (error) {
		return (
			<main className="paper-page">
				<section className="paper-shell">
					<article className="project-card project-card--empty">
						<div className="project-card__content">
							<h2>Create plan is unavailable</h2>
							<p>
								{error instanceof Error
									? error.message
									: "Could not load the selected project right now."}
							</p>
						</div>
					</article>
				</section>
			</main>
		);
	}
}
