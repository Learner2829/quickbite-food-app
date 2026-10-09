export class AppError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (message: string, code = "BAD_REQUEST") =>
  new AppError(400, message, code);

export const unauthorized = (message = "Unauthorized", code = "UNAUTHORIZED") =>
  new AppError(401, message, code);

export const forbidden = (message = "Forbidden", code = "FORBIDDEN") =>
  new AppError(403, message, code);

export const notFound = (message = "Not found", code = "NOT_FOUND") =>
  new AppError(404, message, code);

export const conflict = (message: string, code = "CONFLICT") =>
  new AppError(409, message, code);
