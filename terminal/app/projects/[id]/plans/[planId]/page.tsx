import { PlanDetailView } from "../../../../pages/plan-detail-view";
import { ProjectShell } from "../../../../pages/project-shell";
import {
	getPlan,
	getPlanConversation,
	getPlanDocument,
	getProject
} from "../../../../../lib/orca";

export const dynamic = "force-dynamic";

type PlanDetailPageProps = {
	params: Promise<{ id: string; planId: string }>;
};

export default async function PlanDetailPage({
	params
}: PlanDetailPageProps) {
	const { id, planId } = await params;

	try {
		const [project, plan, document, conversation] = await Promise.all([
			getProject(id),
			getPlan(id, planId),
			getPlanDocument(id, planId),
			getPlanConversation(id, planId, "asc")
		]);

		return (
			<ProjectShell
				project={project}
				activeSection="plans"
				shellClassName="project-shell--detail"
				contentClassName="project-content--detail"
			>
				<PlanDetailView
					projectId={project.project_id}
					plan={plan}
					initialDocument={document}
					initialConversation={conversation}
				/>
			</ProjectShell>
		);
	} catch (error) {
		return (
			<main className="paper-page">
				<section className="paper-shell">
					<article className="project-card project-card--empty">
						<div className="project-card__content">
							<h2>Plan details are unavailable</h2>
							<p>
								{error instanceof Error
									? error.message
									: "Could not load the selected plan right now."}
							</p>
						</div>
					</article>
				</section>
			</main>
		);
	}
}
