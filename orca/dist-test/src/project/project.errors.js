export class ProjectServiceError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
export function toHttpError(error) {
    if (error instanceof ProjectServiceError) {
        return { status: error.status, message: error.message };
    }
    return { status: 500, message: "Internal server error" };
}
