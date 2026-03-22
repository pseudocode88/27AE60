import { ProjectCreateForm } from "../../components/project-create-form";

export const dynamic = "force-dynamic";

export default function CreateProjectPage() {
	return (
		<main className="paper-page">
			<section className="paper-shell paper-shell--form">
				<header className="paper-header paper-header--stacked">
					<div className="paper-header__copy">
						<h1>Create Project</h1>
						<p>List of all projects connect with Orca</p>
					</div>
				</header>

				<ProjectCreateForm />
			</section>
		</main>
	);
}
