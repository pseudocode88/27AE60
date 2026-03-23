import Link from "next/link";
import type { ReactNode } from "react";
import type { OrcaProject } from "../lib/orca";

type ProjectShellProps = {
	project: OrcaProject;
	activeSection: "dashboard" | "plans" | "tickets" | "agents" | "settings";
	children: ReactNode;
};

const SECTIONS: Array<{
	key: ProjectShellProps["activeSection"];
	label: string;
	href?: (projectId: string) => string;
}> = [
	{ key: "dashboard", label: "Dashboard" },
	{
		key: "plans",
		label: "Plans",
		href: (projectId) => `/projects/${projectId}/plans`
	},
	{ key: "tickets", label: "Tickets" },
	{ key: "agents", label: "Agents" },
	{ key: "settings", label: "Settings" }
];

export function ProjectShell({
	project,
	activeSection,
	children
}: ProjectShellProps) {
	return (
		<main className="project-page">
				<section className="project-shell">
					<aside className="project-sidebar">
						<div className="project-sidebar__details">
							<Link href="/" className="project-sidebar__back">
								<svg
									width="24"
									height="24"
									viewBox="0 0 24 24"
									fill="none"
									xmlns="http://www.w3.org/2000/svg"
									aria-hidden="true"
								>
									<path
										d="m15 18-6-6 6-6"
										stroke="currentColor"
										strokeWidth="2"
										strokeLinecap="round"
										strokeLinejoin="round"
									/>
								</svg>
								<span>BACK</span>
							</Link>

							<div className="project-sidebar__summary">
								<h1>{project.name}</h1>
								<p>{project.description}</p>
							</div>
						</div>

					<nav className="project-sidebar__nav" aria-label="Project sections">
						{SECTIONS.map((section) => {
							const isActive = section.key === activeSection;

							if (!section.href) {
								return (
									<span
										key={section.key}
										className="project-sidebar__nav-item"
										aria-disabled="true"
									>
										{section.label}
									</span>
								);
							}

							return (
								<Link
									key={section.key}
									href={section.href(project.project_id)}
									className={isActive ? "is-active" : undefined}
									aria-current={isActive ? "page" : undefined}
								>
									{section.label}
								</Link>
							);
						})}
					</nav>
				</aside>

				<div className="project-content">{children}</div>
			</section>
		</main>
	);
}
