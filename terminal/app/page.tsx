import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { listProjects, type OrcaProject } from "../lib/orca";
import { ButtonLink } from "../components/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
	let projects: OrcaProject[] = [];
	let loadError = "";

	try {
		projects = await listProjects();
	} catch (error) {
		projects = [];
		loadError =
			error instanceof Error ? error.message : "Could not load projects right now.";
	}

	return (
		<main className="paper-page">
			<section className="paper-shell">
				<header className="paper-header">
					<div className="paper-header__copy">
						<h1>Projects</h1>
						<p>List of all projects connect with Orca</p>
					</div>
					<ButtonLink href="/create">Create</ButtonLink>
				</header>

				<div className="project-list" aria-live="polite">
					{loadError ? (
						<article className="project-card project-card--empty">
							<div className="project-card__content">
								<h2>Projects are unavailable</h2>
								<p>{loadError}</p>
							</div>
						</article>
					) : null}

					{!loadError && projects.length === 0 ? (
						<article className="project-card project-card--empty">
							<div className="project-card__content">
								<h2>No projects yet</h2>
								<p>Create your first project</p>
							</div>
						</article>
					) : null}

					{projects.map((project) => (
						<Link
							key={project.project_id}
							href={`/projects/${project.project_id}/plans`}
							className="project-card"
						>
							<div className="project-card__content">
								<h2>{project.name}</h2>
								<p>{project.description}</p>
							</div>
							<span className="project-card__chevron" aria-hidden="true">
								<ChevronRight size={24} strokeWidth={2} />
							</span>
						</Link>
					))}
				</div>
			</section>
		</main>
	);
}
