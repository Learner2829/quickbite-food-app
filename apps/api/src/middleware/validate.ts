import { NextFunction, Request, Response } from "express";
import { ZodError, ZodTypeAny } from "zod";
import { AppError } from "../utils/errors";

type Source = "body" | "query" | "params";

/** Validates and replaces the given request property using a Zod schema. */
export function validate(schema: ZodTypeAny, source: Source = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      (req as unknown as Record<Source, unknown>)[source] = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const message = error.errors
          .map((issue) => `${issue.path.join(".") || source}: ${issue.message}`)
          .join(", ");
        return next(new AppError(400, message, "VALIDATION_ERROR"));
      }
      next(error);
    }
  };
}
