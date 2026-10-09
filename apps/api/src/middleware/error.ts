import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/errors";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { message: "Route not found", code: "NOT_FOUND" } });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return res
      .status(err.status)
      .json({ error: { message: err.message, code: err.code ?? "ERROR" } });
  }

  // Prisma unique constraint violation
  const maybe = err as { code?: string; message?: string };
  if (maybe?.code === "P2002") {
    return res
      .status(409)
      .json({ error: { message: "A record with these details already exists", code: "CONFLICT" } });
  }
  if (maybe?.code === "P2025") {
    return res
      .status(404)
      .json({ error: { message: "Record not found", code: "NOT_FOUND" } });
  }

  // eslint-disable-next-line no-console
  console.error("[error]", err);
  res.status(500).json({ error: { message: "Internal server error", code: "INTERNAL" } });
}
