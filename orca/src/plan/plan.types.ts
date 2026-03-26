export type PlanStatus =
	| "draft"
	| "plan approved"
	| "ready for dev"
	| "in dev"
	| "in review"
	| "done"
	| "on hold"
	| "archived";

export type PlanSectionKey =
	| "goal"
	| "scope"
	| "features"
	| "technical"
	| "acceptance"
	| "tickets"
	| "assignee"
	| "reviewer";

export type ConversationMessageFrom = "Human" | "Jarred" | "Tool Call";

export type PlanIndexRow = {
	id: number;
	plan_id: string;
	name: string;
	status: PlanStatus;
	created_on: string;
	modified_on: string;
};

export type PlanDocument = {
	id: number;
	plan_id: number;
	goal: string;
	scope: string;
	features: string;
	technical: string;
	acceptance: string;
	tickets: string;
	assignee: string;
	reviewer: string;
	supersedes: number | null;
};

export type PlanConversationMessage = {
	id: number;
	plan_id: number;
	message: string;
	from: ConversationMessageFrom;
	created_on: string;
};

export type CreatePlanInput = {
	name: string;
};

export type UpdatePlanStatusInput = {
	status: PlanStatus;
};

export type UpdatePlanDocumentInput = Partial<
	Pick<
		PlanDocument,
		| "goal"
		| "scope"
		| "features"
		| "technical"
		| "acceptance"
		| "tickets"
		| "assignee"
		| "reviewer"
		| "supersedes"
	>
>;
