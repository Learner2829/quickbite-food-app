import type { Portal } from "./types";

export const PORTAL_LABEL: Record<Portal, string> = {
  USER: "User",
  RIDER: "Rider",
  ADMIN: "Admin"
};

/** Landing page for each account role after signing in. */
export const HOME_BY_ROLE: Record<string, string> = {
  CUSTOMER: "/",
  RIDER: "/rider",
  ADMIN: "/admin",
  OWNER: "/admin"
};

export const homePathForRole = (role?: string | null): string =>
  role ? HOME_BY_ROLE[role] ?? "/" : "/";
