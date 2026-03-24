export type TicketStoryType = "user_story" | "technical_story" | "design_story";

export type TicketPriority = "low" | "medium" | "high";

export type TicketStatus = "todo" | "in-progress" | "review" | "done";

export type Ticket = {
	id: string;
	plan_id: string;
	project_id: string;
	title: string;
	description: string;
	story_type: TicketStoryType;
	priority: TicketPriority;
	status: TicketStatus;
	acceptance_criteria: string;
	implementation_notes: string;
	blocked_by: string[];
	created_at: string;
	updated_at: string;
};

export type CreateTicketInput = {
	plan_id: string;
	project_id: string;
	title: string;
	description: string;
	story_type: TicketStoryType;
	priority: TicketPriority;
	acceptance_criteria: string;
	implementation_notes: string;
	blocked_by: string[];
};

export type BatchCreateTicketItemInput = {
	title: string;
	description: string;
	story_type: TicketStoryType;
	priority: TicketPriority;
	acceptance_criteria: string;
	implementation_notes: string;
	blocked_by_titles: string[];
};

export type BatchCreateTicketsInput = {
	plan_id: string;
	project_id: string;
	tickets: BatchCreateTicketItemInput[];
};

export type ListTicketsFilters = {
	plan_id?: string;
	project_id?: string;
	status?: TicketStatus;
};

export type UpdateTicketInput = Partial<
	Pick<
		Ticket,
		| "title"
		| "description"
		| "story_type"
		| "priority"
		| "acceptance_criteria"
		| "implementation_notes"
		| "blocked_by"
	>
>;

export type UpdateTicketStatusInput = {
	status: TicketStatus;
};

export type BatchCreateTicketsResult = {
	ticket_ids: string[];
	dependency_graph: Record<string, string[]>;
};
