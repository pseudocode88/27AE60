export type TicketType = "feature" | "issue" | "chore";

export type TicketStatus = "todo" | "in progress" | "review" | "done" | "hold";

export type Ticket = {
	id: number;
	ticket_id: string;
	title: string;
	type: TicketType;
	body_path: string;
	blocked_by: string[];
	status: TicketStatus;
	assignee: string | null;
	reviewer: string | null;
	created_on: string;
	modified_on: string;
	closed_on: string | null;
};

export type CreateTicketInput = {
	title: string;
	type: TicketType;
	body: string;
	blocked_by?: string[];
};

export type UpdateTicketStatusInput = {
	status: TicketStatus;
};

export type UpdateTicketBlockedByInput = {
	blocked_by: string[];
};

export type TicketSummaryItem = {
	ticket_id: string;
	title: string;
	body_path: string;
};
