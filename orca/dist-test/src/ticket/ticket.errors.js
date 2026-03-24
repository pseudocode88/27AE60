export class TicketServiceError extends Error {
    status;
    details;
    constructor(status, message, details) {
        super(message);
        this.status = status;
        this.details = details;
    }
}
export function toHttpError(error) {
    if (error instanceof TicketServiceError) {
        return {
            status: error.status,
            message: error.message,
            details: error.details
        };
    }
    return { status: 500, message: "Internal server error" };
}
