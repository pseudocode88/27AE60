import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { OrcaProject } from "../../lib/orca";
import styles from "./sidebar.module.css";

export type SidebarSectionKey =
	| "dashboard"
	| "plans"
	| "tickets"
	| "agents"
	| "settings";

type SidebarProps = {
	project: OrcaProject;
	activeSection: SidebarSectionKey;
};

const SECTIONS: Array<{
	key: SidebarSectionKey;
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

export function Sidebar({ project, activeSection }: SidebarProps) {
	return (
		<aside className={styles.sidebar}>
			<div className={styles.details}>
				<Link href="/" className={styles.back}>
					<ChevronLeft
						className={styles.backIcon}
						size={24}
						strokeWidth={2}
						aria-hidden="true"
					/>
					<span>BACK</span>
				</Link>

				<div className={styles.summary}>
					<h1>{project.name}</h1>
					<p>{project.description}</p>
				</div>
			</div>

			<nav className={styles.nav} aria-label="Project sections">
				{SECTIONS.map((section) => {
					const isActive = section.key === activeSection;

					if (!section.href) {
						return (
							<span
								key={section.key}
								className={styles.navItem}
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
							className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`.trim()}
							aria-current={isActive ? "page" : undefined}
						>
							{section.label}
						</Link>
					);
				})}
			</nav>
		</aside>
	);
}
