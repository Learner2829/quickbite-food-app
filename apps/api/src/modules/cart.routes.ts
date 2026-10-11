import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { badRequest, conflict, notFound } from "../utils/errors";
import { round2 } from "../utils/money";

const router = Router();
router.use(requireAuth);

async function loadCart(userId: string) {
  return prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { menuItem: { include: { restaurant: true } } } } }
  });
}

type CartWithItems = NonNullable<Awaited<ReturnType<typeof loadCart>>>;

function serializeCart(cart: CartWithItems | null) {
  if (!cart) {
    return { id: null, restaurantId: null, restaurant: null, items: [], subtotal: 0, count: 0 };
  }
  const items = cart.items.map((item) => ({
    id: item.id,
    menuItemId: item.menuItemId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    name: item.menuItem.name,
    emoji: item.menuItem.emoji,
    imageUrl: item.menuItem.imageUrl,
    isAvailable: item.menuItem.isAvailable,
    lineTotal: round2(item.unitPrice * item.quantity)
  }));
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const restaurant = cart.items[0]?.menuItem.restaurant ?? null;
  return {
    id: cart.id,
    restaurantId: cart.restaurantId,
    restaurant: restaurant
      ? { id: restaurant.id, name: restaurant.name, deliveryFee: restaurant.deliveryFee, minOrder: restaurant.minOrder }
      : null,
    items,
    subtotal,
    count
  };
}

const addItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).default(1)
});

const updateItemSchema = z.object({
  quantity: z.number().int()
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const cart = await loadCart(req.user!.id);
    res.json({ cart: serializeCart(cart) });
  })
);

router.post(
  "/items",
  validate(addItemSchema),
  asyncHandler(async (req, res) => {
    const { menuItemId, quantity } = req.body as z.infer<typeof addItemSchema>;
    const userId = req.user!.id;

    const menuItem = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
    if (!menuItem) throw notFound("Menu item not found");
    if (!menuItem.isAvailable) throw badRequest("That dish is currently unavailable");

    let cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) cart = await prisma.cart.create({ data: { userId } });

    if (cart.restaurantId && cart.restaurantId !== menuItem.restaurantId) {
      throw conflict("Your cart contains items from another restaurant. Clear it first.");
    }

    const existing = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, menuItemId }
    });

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + quantity, unitPrice: menuItem.price }
      });
    } else {
      await prisma.cartItem.create({
        data: { cartId: cart.id, menuItemId, quantity, unitPrice: menuItem.price }
      });
    }

    if (!cart.restaurantId) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: { restaurantId: menuItem.restaurantId }
      });
    }

    const updated = await loadCart(userId);
    res.status(201).json({ cart: serializeCart(updated) });
  })
);

router.patch(
  "/items/:id",
  validate(updateItemSchema),
  asyncHandler(async (req, res) => {
    const { quantity } = req.body as z.infer<typeof updateItemSchema>;
    const userId = req.user!.id;

    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw notFound("Cart not found");

    const item = await prisma.cartItem.findFirst({
      where: { id: req.params.id, cartId: cart.id }
    });
    if (!item) throw notFound("Cart item not found");

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    }

    const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
    if (remaining === 0) {
      await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
    }

    const updated = await loadCart(userId);
    res.json({ cart: serializeCart(updated) });
  })
);

router.delete(
  "/items/:id",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw notFound("Cart not found");

    const item = await prisma.cartItem.findFirst({
      where: { id: req.params.id, cartId: cart.id }
    });
    if (!item) throw notFound("Cart item not found");

    await prisma.cartItem.delete({ where: { id: item.id } });

    const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
    if (remaining === 0) {
      await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
    }

    const updated = await loadCart(userId);
    res.json({ cart: serializeCart(updated) });
  })
);

router.delete(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
    }
    res.json({ cart: serializeCart(null) });
  })
);

export default router;
