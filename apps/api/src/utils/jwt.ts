import jwt, { SignOptions } from "jsonwebtoken";
import { config } from "../config";
import { unauthorized } from "./errors";

export interface TokenPayload {
  sub: string;
  role: string;
}

const base: SignOptions = { issuer: "quickbite" };

export function signAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwt.accessSecret, {
    ...base,
    expiresIn: config.jwt.accessTtl as SignOptions["expiresIn"]
  });
}

export function signRefreshToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    ...base,
    expiresIn: config.jwt.refreshTtl as SignOptions["expiresIn"]
  });
}

export function verifyAccessToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, config.jwt.accessSecret) as TokenPayload;
  } catch {
    throw unauthorized("Invalid or expired access token", "TOKEN_INVALID");
  }
}

export function verifyRefreshToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, config.jwt.refreshSecret) as TokenPayload;
  } catch {
    throw unauthorized("Invalid or expired refresh token", "TOKEN_INVALID");
  }
}

export function issueTokens(payload: TokenPayload) {
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload)
  };
}
