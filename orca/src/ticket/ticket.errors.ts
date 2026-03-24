export class TicketServiceError extends Error {
	status: number;
	details?: Record<string, unknown>;

	constructor(status: number, message: string, details?: Record<string, unknown>) {
		super(message);
		this.status = status;
		this.details = details;
	}
}

export function toHttpError(error: unknown): {
	status: number;
	message: string;
	details?: Record<string, unknown>;
} {
	if (error instanceof TicketServiceError) {
		return {
			status: error.status,
			message: error.message,
			details: error.details
		};
	}

	return { status: 500, message: "Internal server error" };
}
