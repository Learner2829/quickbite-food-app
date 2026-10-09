import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth, requireRole } from "../middleware/auth";
import { forbidden, notFound } from "../utils/errors";

const router = Router();
router.use(requireAuth, requireRole("OWNER", "ADMIN"));

async function ownedRestaurantId(userId: string, role: string): Promise<string> {
  const restaurant = await prisma.restaurant.findFirst({
    where: role === "ADMIN" ? {} : { ownerId: userId },
    orderBy: { createdAt: "asc" }
  });
  if (!restaurant) throw notFound("No restaurant is linked to this account");
  return restaurant.id;
}

const restaurantSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  address: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  deliveryFee: z.number().min(0).default(2.99),
  minOrder: z.number().min(0).default(0),
  etaMinutes: z.number().int().min(1).default(30),
  isOpen: z.boolean().default(true)
});

const restaurantUpdateSchema = restaurantSchema.partial();

const menuItemSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.number().min(0),
  categoryId: z.string().optional(),
  emoji: z.string().optional(),
  imageUrl: z.string().url().optional(),
  tags: z.string().optional(),
  isAvailable: z.boolean().default(true)
});

const menuItemUpdateSchema = menuItemSchema.partial();

const availabilitySchema = z.object({ isAvailable: z.boolean() });

const categorySchema = z.object({
  name: z.string().min(1),
  sortOrder: z.number().int().default(0)
});

/** GET /owner/restaurant */
router.get(
  "/restaurant",
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findFirst({
      where: req.user!.role === "ADMIN" ? {} : { ownerId: req.user!.id },
      include: {
        categories: { orderBy: { sortOrder: "asc" } },
        menuItems: { orderBy: { name: "asc" } }
      },
      orderBy: { createdAt: "asc" }
    });
    res.json({ restaurant });
  })
);

/** POST /owner/restaurant */
router.post(
  "/restaurant",
  validate(restaurantSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof restaurantSchema>;
    const restaurant = await prisma.restaurant.create({
      data: { ...data, ownerId: req.user!.id }
    });
    res.status(201).json({ restaurant });
  })
);

/** PATCH /owner/restaurant */
router.patch(
  "/restaurant",
  validate(restaurantUpdateSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = await ownedRestaurantId(req.user!.id, req.user!.role);
    const restaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: req.body
    });
    res.json({ restaurant });
  })
);

/** GET /owner/orders */
router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const restaurantId = await ownedRestaurantId(req.user!.id, req.user!.role);
    const orders = await prisma.order.findMany({
      where: { restaurantId },
      include: { items: true, customer: { select: { id: true, name: true, phone: true } } },
      orderBy: { placedAt: "desc" }
    });
    res.json({ orders });
  })
);

/** GET /owner/menu-items */
router.get(
  "/menu-items",
  asyncHandler(async (req, res) => {
    const restaurantId = await ownedRestaurantId(req.user!.id, req.user!.role);
    const menuItems = await prisma.menuItem.findMany({
      where: { restaurantId },
      orderBy: { name: "asc" }
    });
    res.json({ menuItems });
  })
);

/** POST /owner/menu-items */
router.post(
  "/menu-items",
  validate(menuItemSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = await ownedRestaurantId(req.user!.id, req.user!.role);
    const menuItem = await prisma.menuItem.create({
      data: { ...(req.body as z.infer<typeof menuItemSchema>), restaurantId }
    });
    res.status(201).json({ menuItem });
  })
);

async function assertOwnsItem(itemId: string, userId: string, role: string) {
  const item = await prisma.menuItem.findUnique({
    where: { id: itemId },
    include: { restaurant: true }
  });
  if (!item) throw notFound("Menu item not found");
  if (role !== "ADMIN" && item.restaurant.ownerId !== userId) {
    throw forbidden("You do not own this menu item");
  }
  return item;
}

/** PATCH /owner/menu-items/:id */
router.patch(
  "/menu-items/:id",
  validate(menuItemUpdateSchema),
  asyncHandler(async (req, res) => {
    await assertOwnsItem(req.params.id, req.user!.id, req.user!.role);
    const menuItem = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json({ menuItem });
  })
);

/** PATCH /owner/menu-items/:id/availability */
router.patch(
  "/menu-items/:id/availability",
  validate(availabilitySchema),
  asyncHandler(async (req, res) => {
    await assertOwnsItem(req.params.id, req.user!.id, req.user!.role);
    const menuItem = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: { isAvailable: (req.body as z.infer<typeof availabilitySchema>).isAvailable }
    });
    res.json({ menuItem });
  })
);

/** DELETE /owner/menu-items/:id */
router.delete(
  "/menu-items/:id",
  asyncHandler(async (req, res) => {
    await assertOwnsItem(req.params.id, req.user!.id, req.user!.role);
    await prisma.menuItem.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

/** POST /owner/categories */
router.post(
  "/categories",
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const restaurantId = await ownedRestaurantId(req.user!.id, req.user!.role);
    const category = await prisma.category.create({
      data: { ...(req.body as z.infer<typeof categorySchema>), restaurantId }
    });
    res.status(201).json({ category });
  })
);

export default router;
