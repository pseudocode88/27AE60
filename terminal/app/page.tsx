import Link from "next/link";
import { listProjects, type OrcaProject } from "../lib/orca";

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
					<Link href="/create" className="paper-button paper-button--primary">
						Create
					</Link>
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
								<svg
									width="24"
									height="24"
									viewBox="0 0 24 24"
									fill="none"
									xmlns="http://www.w3.org/2000/svg"
								>
									<path
										d="m9 18 6-6-6-6"
										stroke="currentColor"
										strokeWidth="2"
										strokeLinecap="round"
										strokeLinejoin="round"
									/>
								</svg>
							</span>
						</Link>
					))}
				</div>
			</section>
		</main>
	);
}
