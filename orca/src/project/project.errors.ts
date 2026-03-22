export class ProjectServiceError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

export function toHttpError(error: unknown): { status: number; message: string } {
	if (error instanceof ProjectServiceError) {
		return { status: error.status, message: error.message };
	}

	return { status: 500, message: "Internal server error" };
}
