import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth, requireRole } from "../middleware/auth";
import { forbidden, notFound } from "../utils/errors";

const router = Router();
router.use(requireAuth, requireRole("RIDER", "ADMIN"));

async function riderProfileFor(userId: string, role: string) {
  if (role === "ADMIN") {
    return prisma.riderProfile.findFirst();
  }
  return prisma.riderProfile.findUnique({ where: { userId } });
}

const locationSchema = z.object({
  lat: z.number(),
  lng: z.number()
});

const riderStatusSchema = z.object({
  status: z.enum(["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"]),
  note: z.string().optional()
});

const availabilitySchema = z.object({ isAvailable: z.boolean() });

/** GET /rider/me - profile plus workload stats. */
router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) {
      res.json({ rider: null, stats: null });
      return;
    }
    const orders = await prisma.order.findMany({
      where: { riderId: profile.id },
      select: { status: true }
    });
    res.json({
      rider: profile,
      stats: {
        assigned: orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status)).length,
        delivered: orders.filter((o) => o.status === "DELIVERED").length,
        total: orders.length
      }
    });
  })
);

/** PATCH /rider/availability */
router.patch(
  "/availability",
  validate(availabilitySchema),
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) throw notFound("Rider profile not found");
    const updated = await prisma.riderProfile.update({
      where: { id: profile.id },
      data: { isAvailable: (req.body as z.infer<typeof availabilitySchema>).isAvailable }
    });
    res.json({ rider: updated });
  })
);

/** GET /rider/deliveries - assigned to me plus unassigned ready orders. */
router.get(
  "/deliveries",
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) throw notFound("Rider profile not found");

    const [assigned, available] = await Promise.all([
      prisma.order.findMany({
        where: { riderId: profile.id },
        include: {
          items: true,
          restaurant: { select: { id: true, name: true, address: true, lat: true, lng: true } },
          address: true
        },
        orderBy: { placedAt: "desc" }
      }),
      prisma.order.findMany({
        where: { riderId: null, status: { in: ["READY", "PREPARING", "ACCEPTED"] } },
        include: {
          items: true,
          restaurant: { select: { id: true, name: true, address: true, lat: true, lng: true } },
          address: true
        },
        orderBy: { placedAt: "asc" }
      })
    ]);

    res.json({ assigned, available });
  })
);

/** POST /rider/deliveries/:id/accept */
router.post(
  "/deliveries/:id/accept",
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) throw notFound("Rider profile not found");

    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound("Order not found");
    if (order.riderId) throw forbidden("This delivery is already assigned");
    if (["DELIVERED", "CANCELLED"].includes(order.status)) {
      throw forbidden("This order can no longer be accepted");
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        riderId: profile.id,
        status: "PICKED_UP",
        statusHistory: { create: { status: "PICKED_UP", note: "Rider accepted the delivery" } }
      }
    });
    res.json({ order: updated });
  })
);

/** PATCH /rider/deliveries/:id/status */
router.patch(
  "/deliveries/:id/status",
  validate(riderStatusSchema),
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) throw notFound("Rider profile not found");

    const { status, note } = req.body as z.infer<typeof riderStatusSchema>;
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound("Order not found");
    if (req.user!.role !== "ADMIN" && order.riderId !== profile.id) {
      throw forbidden("This delivery is not assigned to you");
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status,
        deliveredAt: status === "DELIVERED" ? new Date() : order.deliveredAt,
        paymentStatus:
          status === "DELIVERED" && order.paymentMethod.toLowerCase().includes("cash")
            ? "PAID"
            : undefined,
        statusHistory: { create: { status, note } }
      }
    });
    res.json({ order: updated });
  })
);

/** PATCH /rider/location */
router.patch(
  "/location",
  validate(locationSchema),
  asyncHandler(async (req, res) => {
    const profile = await riderProfileFor(req.user!.id, req.user!.role);
    if (!profile) throw notFound("Rider profile not found");
    const { lat, lng } = req.body as z.infer<typeof locationSchema>;
    const updated = await prisma.riderProfile.update({
      where: { id: profile.id },
      data: { currentLat: lat, currentLng: lng }
    });
    res.json({ rider: updated });
  })
);

export default router;
