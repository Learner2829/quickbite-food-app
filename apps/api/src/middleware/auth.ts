import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { prisma } from "../prisma";
import { forbidden, unauthorized } from "../utils/errors";

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(unauthorized("Missing bearer token"));
  }
  const token = header.slice("Bearer ".length).trim();
  const payload = verifyAccessToken(token);

  // A deactivated account can no longer use the API, even with a valid token.
  prisma.user
    .findUnique({ where: { id: payload.sub }, select: { isActive: true } })
    .then((user) => {
      if (!user || !user.isActive) {
        return next(forbidden("Your account has been deactivated"));
      }
      req.user = { id: payload.sub, role: payload.role };
      next();
    })
    .catch(next);
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden("You do not have access to this resource"));
    }
    next();
  };
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = verifyAccessToken(header.slice("Bearer ".length).trim());
      req.user = { id: payload.sub, role: payload.role };
    } catch {
      /* ignore invalid token for optional auth */
    }
  }
  next();
}