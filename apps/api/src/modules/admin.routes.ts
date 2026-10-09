import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth, requireRole } from "../middleware/auth";
import { badRequest, forbidden, notFound } from "../utils/errors";

const router = Router();
router.use(requireAuth, requireRole("ADMIN", "OWNER"));

const ORDER_STATUSES = [
  "PENDING",
  "APPROVED",
  "ASSIGNED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED"
] as const;

/** GET /admin/stats - platform overview. */
router.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const [
      totalOrders,
      pendingOrders,
      activeOrders,
      activeRiders,
      totalRiders,
      totalRestaurants,
      totalUsers,
      delivered
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({
        where: {
          status: {
            in: ["APPROVED", "ASSIGNED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP", "OUT_FOR_DELIVERY"]
          }
        }
      }),
      prisma.riderProfile.count({ where: { isAvailable: true } }),
      prisma.riderProfile.count(),
      prisma.restaurant.count(),
      prisma.user.count(),
      prisma.order.aggregate({ _sum: { total: true }, where: { status: "DELIVERED" } })
    ]);

    res.json({
      stats: {
        totalOrders,
        pendingOrders,
        activeOrders,
        activeRiders,
        totalRiders,
        totalRestaurants,
        totalUsers,
        revenue: delivered._sum.total ?? 0
      }
    });
  })
);

/** GET /admin/users?role=&q= */
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const { role, q } = req.query as { role?: string; q?: string };
    const users = await prisma.user.findMany({
      where: {
        ...(role ? { role } : {}),
        ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {})
      },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: "desc" }
    });
    res.json({ users });
  })
);

/** PATCH /admin/users/:id/active - activate or deactivate an account. */
router.patch(
  "/users/:id/active",
  validate(z.object({ isActive: z.boolean() })),
  asyncHandler(async (req, res) => {
    const { isActive } = req.body as { isActive: boolean };
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw notFound("User not found");
    if (target.id === req.user!.id && !isActive) {
      throw forbidden("You cannot deactivate your own account");
    }
    const user = await prisma.user.update({
      where: { id: target.id },
      data: { isActive },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true
      }
    });
    res.json({ user });
  })
);

/** GET /admin/riders - riders with availability and workload. */
router.get(
  "/riders",
  asyncHandler(async (_req, res) => {
    const riders = await prisma.riderProfile.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        orders: { select: { id: true, status: true } }
      },
      orderBy: { id: "asc" }
    });

    res.json({
      riders: riders.map((rider) => ({
        id: rider.id,
        userId: rider.userId,
        name: rider.user.name,
        email: rider.user.email,
        phone: rider.user.phone,
        vehicle: rider.vehicle,
        isAvailable: rider.isAvailable,
        currentLat: rider.currentLat,
        currentLng: rider.currentLng,
        assignedCount: rider.orders.filter(
          (o) => !["DELIVERED", "CANCELLED"].includes(o.status)
        ).length,
        totalDeliveries: rider.orders.filter((o) => o.status === "DELIVERED").length
      }))
    });
  })
);

/** PATCH /admin/riders/:id/availability */
router.patch(
  "/riders/:id/availability",
  validate(z.object({ isAvailable: z.boolean() })),
  asyncHandler(async (req, res) => {
    const { isAvailable } = req.body as { isAvailable: boolean };
    const rider = await prisma.riderProfile.findUnique({ where: { id: req.params.id } });
    if (!rider) throw notFound("Rider not found");
    const updated = await prisma.riderProfile.update({
      where: { id: rider.id },
      data: { isAvailable }
    });
    res.json({ rider: updated });
  })
);

/** POST /admin/riders - create a rider account. */
router.post(
  "/riders",
  validate(
    z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      vehicle: z.string().optional()
    })
  ),
  asyncHandler(async (req, res) => {
    const { name, email, phone, vehicle } = req.body as {
      name: string;
      email: string;
      phone?: string;
      vehicle?: string;
    };
    const { default: bcrypt } = await import("bcryptjs");
    const passwordHash = await bcrypt.hash("password123", 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role: "RIDER",
        riderProfile: { create: { vehicle: vehicle ?? "Scooter", isAvailable: true } }
      },
      include: { riderProfile: true }
    });
    res.status(201).json({ user });
  })
);

/* ----------------------------- Restaurants ----------------------------- */

const restaurantSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  address: z.string().optional(),
  ownerId: z.string().optional(),
  deliveryFee: z.number().min(0).default(2.99),
  minOrder: z.number().min(0).default(0),
  etaMinutes: z.number().int().min(1).default(30),
  isOpen: z.boolean().default(true)
});

/** GET /admin/restaurants */
router.get(
  "/restaurants",
  asyncHandler(async (_req, res) => {
    const restaurants = await prisma.restaurant.findMany({
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { menuItems: true, orders: true } }
      },
      orderBy: { createdAt: "asc" }
    });
    res.json({ restaurants });
  })
);

/** POST /admin/restaurants */
router.post(
  "/restaurants",
  validate(restaurantSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof restaurantSchema>;
    const restaurant = await prisma.restaurant.create({
      data: { ...body, ownerId: body.ownerId ?? req.user!.id }
    });
    res.status(201).json({ restaurant });
  })
);

/** PATCH /admin/restaurants/:id */
router.patch(
  "/restaurants/:id",
  validate(restaurantSchema.partial()),
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({ where: { id: req.params.id } });
    if (!restaurant) throw notFound("Restaurant not found");
    const updated = await prisma.restaurant.update({
      where: { id: restaurant.id },
      data: req.body
    });
    res.json({ restaurant: updated });
  })
);

/** DELETE /admin/restaurants/:id */
router.delete(
  "/restaurants/:id",
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({ where: { id: req.params.id } });
    if (!restaurant) throw notFound("Restaurant not found");
    await prisma.restaurant.delete({ where: { id: restaurant.id } });
    res.json({ ok: true });
  })
);

/* ------------------------------ Menu items ----------------------------- */

const menuItemSchema = z.object({
  restaurantId: z.string().min(1),
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.number().min(0),
  emoji: z.string().optional(),
  categoryId: z.string().optional(),
  isAvailable: z.boolean().default(true)
});

/** GET /admin/menu-items?restaurantId= */
router.get(
  "/menu-items",
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.query as { restaurantId?: string };
    const menuItems = await prisma.menuItem.findMany({
      where: restaurantId ? { restaurantId } : {},
      orderBy: { name: "asc" }
    });
    res.json({ menuItems });
  })
);

/** POST /admin/menu-items */
router.post(
  "/menu-items",
  validate(menuItemSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof menuItemSchema>;
    const restaurant = await prisma.restaurant.findUnique({ where: { id: body.restaurantId } });
    if (!restaurant) throw badRequest("Restaurant not found");
    const menuItem = await prisma.menuItem.create({ data: body });
    res.status(201).json({ menuItem });
  })
);

/** PATCH /admin/menu-items/:id */
router.patch(
  "/menu-items/:id",
  validate(
    menuItemSchema.partial().extend({ isAvailable: z.boolean().optional() })
  ),
  asyncHandler(async (req, res) => {
    const item = await prisma.menuItem.findUnique({ where: { id: req.params.id } });
    if (!item) throw notFound("Menu item not found");
    const menuItem = await prisma.menuItem.update({ where: { id: item.id }, data: req.body });
    res.json({ menuItem });
  })
);

/** DELETE /admin/menu-items/:id */
router.delete(
  "/menu-items/:id",
  asyncHandler(async (req, res) => {
    const item = await prisma.menuItem.findUnique({ where: { id: req.params.id } });
    if (!item) throw notFound("Menu item not found");
    await prisma.menuItem.delete({ where: { id: item.id } });
    res.json({ ok: true });
  })
);

/* -------------------------------- Orders ------------------------------- */

/** GET /admin/orders?status=&restaurantId=&riderId= */
router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const { status, restaurantId, riderId } = req.query as {
      status?: string;
      restaurantId?: string;
      riderId?: string;
    };
    const orders = await prisma.order.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(restaurantId ? { restaurantId } : {}),
        ...(riderId ? { riderId } : {})
      },
      include: {
        items: true,
        customer: { select: { id: true, name: true, phone: true } },
        restaurant: { select: { id: true, name: true } },
        rider: { select: { id: true, user: { select: { name: true } } } }
      },
      orderBy: { placedAt: "desc" }
    });
    res.json({ orders });
  })
);

/** PATCH /admin/orders/:id/assign - allocate (or unassign) a rider. */
router.patch(
  "/orders/:id/assign",
  validate(z.object({ riderId: z.string().nullable() })),
  asyncHandler(async (req, res) => {
    const { riderId } = req.body as { riderId: string | null };
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound("Order not found");

    let note = "Rider unassigned";
    if (riderId) {
      const rider = await prisma.riderProfile.findUnique({
        where: { id: riderId },
        include: { user: true }
      });
      if (!rider) throw badRequest("Rider not found");
      note = `Allocated to ${rider.user.name}`;
      await prisma.notification.create({
        data: {
          userId: rider.userId,
          type: "DELIVERY_ASSIGNED",
          payload: JSON.stringify({ orderId: order.id })
        }
      });
    }

    // Allocation advances the lifecycle: APPROVED (or PENDING) -> ASSIGNED.
    // Unassigning rolls an ASSIGNED order back to APPROVED so it can be reallocated.
    let status = order.status;
    if (riderId && ["PENDING", "APPROVED"].includes(order.status)) {
      status = "ASSIGNED";
    } else if (!riderId && order.status === "ASSIGNED") {
      status = "APPROVED";
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        riderId: riderId ?? null,
        status,
        assignedAt: riderId ? new Date() : null,
        statusHistory: { create: { status, note } }
      },
      include: { rider: { include: { user: { select: { name: true } } } } }
    });

    res.json({ order: updated });
  })
);

/** PATCH /admin/orders/:id/status */
router.patch(
  "/orders/:id/status",
  validate(
    z.object({ status: z.enum(ORDER_STATUSES), note: z.string().optional() })
  ),
  asyncHandler(async (req, res) => {
    const { status, note } = req.body as { status: (typeof ORDER_STATUSES)[number]; note?: string };
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound("Order not found");

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status,
        approvedAt: status === "APPROVED" ? order.approvedAt ?? new Date() : order.approvedAt,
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

/** GET /admin/orders/:id - full detail including status history. */
router.get(
  "/orders/:id",
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
        customer: { select: { id: true, name: true, phone: true } },
        restaurant: true,
        address: true,
        rider: { include: { user: { select: { name: true, phone: true } } } },
        statusHistory: { orderBy: { createdAt: "asc" } }
      }
    });
    if (!order) throw notFound("Order not found");
    res.json({ order });
  })
);

export default router;
