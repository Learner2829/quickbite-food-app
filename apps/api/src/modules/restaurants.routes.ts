import { Router } from "express";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { notFound } from "../utils/errors";

const router = Router();

/**
 * GET /restaurants?q=&category=&open=true
 * Returns restaurants with a menu-item count. Search matches restaurant
 * name/description and the names of their dishes (case-insensitive).
 */
router.get(
  "/restaurants",
  asyncHandler(async (req, res) => {
    const { q, category, open } = req.query as {
      q?: string;
      category?: string;
      open?: string;
    };

    const restaurants = await prisma.restaurant.findMany({
      include: {
        menuItems: { select: { id: true, name: true, categoryId: true } },
        categories: true
      },
      orderBy: { rating: "desc" }
    });

    const term = q?.trim().toLowerCase();
    const filtered = restaurants.filter((r) => {
      if (open === "true" && !r.isOpen) return false;
      if (category) {
        const hasCategory = r.categories.some(
          (c) => c.name.toLowerCase() === category.toLowerCase()
        );
        if (!hasCategory) return false;
      }
      if (term) {
        const inRestaurant =
          r.name.toLowerCase().includes(term) ||
          (r.description ?? "").toLowerCase().includes(term);
        const inMenu = r.menuItems.some((m) => m.name.toLowerCase().includes(term));
        if (!inRestaurant && !inMenu) return false;
      }
      return true;
    });

    res.json({
      restaurants: filtered.map(({ menuItems, categories, ...rest }) => ({
        ...rest,
        menuItemCount: menuItems.length,
        categoryCount: categories.length
      })),
      total: filtered.length
    });
  })
);

/** GET /categories - distinct category names across the platform. */
router.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: "asc" }
    });
    const seen = new Map<string, string>();
    for (const c of categories) seen.set(c.name.toLowerCase(), c.name);
    res.json({ categories: [...seen.values()] });
  })
);

/** GET /restaurants/:id - restaurant detail with categories and full menu. */
router.get(
  "/restaurants/:id",
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: req.params.id },
      include: {
        categories: { orderBy: { sortOrder: "asc" } },
        menuItems: { orderBy: { name: "asc" } }
      }
    });
    if (!restaurant) throw notFound("Restaurant not found");
    res.json({ restaurant });
  })
);

/** GET /restaurants/:id/menu */
router.get(
  "/restaurants/:id/menu",
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({ where: { id: req.params.id } });
    if (!restaurant) throw notFound("Restaurant not found");
    const menuItems = await prisma.menuItem.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { name: "asc" }
    });
    res.json({ menuItems });
  })
);

/** GET /menu-items/:id */
router.get(
  "/menu-items/:id",
  asyncHandler(async (req, res) => {
    const item = await prisma.menuItem.findUnique({
      where: { id: req.params.id },
      include: { restaurant: { select: { id: true, name: true } } }
    });
    if (!item) throw notFound("Menu item not found");
    res.json({ menuItem: item });
  })
);

export default router;
