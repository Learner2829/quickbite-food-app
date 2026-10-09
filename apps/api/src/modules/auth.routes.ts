import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { issueTokens, verifyRefreshToken } from "../utils/jwt";
import { conflict, forbidden, unauthorized } from "../utils/errors";

const PORTAL_ROLES: Record<string, string[]> = {
  USER: ["CUSTOMER"],
  RIDER: ["RIDER"],
  ADMIN: ["ADMIN", "OWNER"]
};

const router = Router();

type WithHash = { passwordHash: string; [key: string]: unknown };

function publicUser(user: WithHash) {
  const { passwordHash: _omit, ...rest } = user;
  return rest;
}

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("A valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().min(5).optional(),
  role: z.enum(["CUSTOMER", "RIDER"]).optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  portal: z.enum(["USER", "RIDER", "ADMIN"]).optional()
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1)
});

router.post(
  "/register",
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, role } = req.body as z.infer<typeof registerSchema>;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw conflict("That email is already registered");

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, phone, role: role ?? "CUSTOMER" }
    });

    if (user.role === "RIDER") {
      await prisma.riderProfile.create({ data: { userId: user.id } });
    }

    const tokens = issueTokens({ sub: user.id, role: user.role });
    res.status(201).json({ user: publicUser({ ...user, addresses: [] }), ...tokens });
  })
);

router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password, portal } = req.body as z.infer<typeof loginSchema>;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { addresses: true }
    });
    if (!user) throw unauthorized("Invalid email or password");

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw unauthorized("Invalid email or password");

    if (!user.isActive) {
      throw forbidden("Your account has been deactivated. Contact the admin.");
    }

    if (portal && !PORTAL_ROLES[portal].includes(user.role)) {
      throw forbidden("This account cannot sign in through the selected portal", "WRONG_PORTAL");
    }

    const tokens = issueTokens({ sub: user.id, role: user.role });
    res.json({ user: publicUser(user), ...tokens });
  })
);

router.post(
  "/refresh",
  validate(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    const payload = verifyRefreshToken(refreshToken);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw unauthorized();
    res.json(issueTokens({ sub: user.id, role: user.role }));
  })
);

router.post("/logout", (_req, res) => {
  // Stateless JWT: the client discards tokens. Kept for API symmetry.
  res.json({ ok: true });
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { addresses: true }
    });
    if (!user) throw unauthorized();
    res.json({ user: publicUser(user) });
  })
);

export default router;
