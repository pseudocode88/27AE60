import type { ReactNode } from "react";
import type { OrcaProject } from "../../lib/orca";
import { Sidebar, type SidebarSectionKey } from "../../components/sidebar";

type ProjectShellProps = {
	project: OrcaProject;
	activeSection: SidebarSectionKey;
	children: ReactNode;
	contentClassName?: string;
	shellClassName?: string;
};

export function ProjectShell({
	project,
	activeSection,
	children,
	contentClassName,
	shellClassName
}: ProjectShellProps) {
	return (
		<main className="project-page">
			<section
				className={
					shellClassName ? `project-shell ${shellClassName}` : "project-shell"
				}
			>
				<Sidebar project={project} activeSection={activeSection} />

				<div
					className={
						contentClassName
							? `project-content ${contentClassName}`
							: "project-content"
					}
				>
					{children}
				</div>
			</section>
		</main>
	);
}
