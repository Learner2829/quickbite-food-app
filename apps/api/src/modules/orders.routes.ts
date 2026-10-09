import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { config } from "../config";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { badRequest, forbidden, notFound } from "../utils/errors";
import { round2 } from "../utils/money";

const router = Router();
router.use(requireAuth);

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

const addressSchema = z.object({
  label: z.string().optional(),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  postalCode: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional()
});

const createOrderSchema = z
  .object({
    addressId: z.string().optional(),
    address: addressSchema.optional(),
    paymentMethod: z.string().min(1).default("Cash on delivery"),
    notes: z.string().optional(),
    couponCode: z.string().optional()
  })
  .refine((value) => Boolean(value.addressId || value.address), {
    message: "Provide an addressId or an address object",
    path: ["address"]
  });

const statusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().optional()
});

async function couponDiscount(code: string | undefined, subtotal: number) {
  if (!code) return { discount: 0, couponId: null as string | null };
  const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
  if (!coupon) throw badRequest("Invalid coupon code");
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw badRequest("That coupon has expired");
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw badRequest("That coupon has reached its usage limit");
  }
  if (subtotal < coupon.minOrder) {
    throw badRequest(`Minimum order for this coupon is $${coupon.minOrder.toFixed(2)}`);
  }
  const discount =
    coupon.type === "PERCENT" ? (subtotal * coupon.value) / 100 : coupon.value;
  return { discount: round2(Math.min(discount, subtotal)), couponId: coupon.id };
}

/** POST /orders - create an order from the current user's cart. */
router.post(
  "/",
  validate(createOrderSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createOrderSchema>;
    const userId = req.user!.id;

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { items: { include: { menuItem: true } } }
    });
    if (!cart || cart.items.length === 0) throw badRequest("Your cart is empty");
    if (!cart.restaurantId) throw badRequest("Cart has no restaurant");

    const restaurant = await prisma.restaurant.findUnique({ where: { id: cart.restaurantId } });
    if (!restaurant) throw notFound("Restaurant not found");

    // Resolve delivery address.
    let addressId = body.addressId ?? null;
    if (addressId) {
      const address = await prisma.address.findFirst({ where: { id: addressId, userId } });
      if (!address) throw badRequest("Delivery address not found");
    } else if (body.address) {
      const created = await prisma.address.create({ data: { ...body.address, userId } });
      addressId = created.id;
    }

    const subtotal = round2(
      cart.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    );
    const { discount } = await couponDiscount(body.couponCode, subtotal);
    const deliveryFee = restaurant.deliveryFee ?? config.defaultDeliveryFee;
    const tax = round2((subtotal - discount) * config.taxRate);
    const total = round2(subtotal - discount + deliveryFee + tax);

    const isCod = body.paymentMethod.toLowerCase().includes("cash");
    const paymentStatus = isCod ? "PENDING" : "PAID";

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          customerId: userId,
          restaurantId: restaurant.id,
          addressId,
          status: "PENDING",
          subtotal,
          deliveryFee,
          tax,
          discount,
          total,
          paymentStatus,
          paymentMethod: body.paymentMethod,
          notes: body.notes,
          items: {
            create: cart.items.map((item) => ({
              menuItemId: item.menuItemId,
              nameSnapshot: item.menuItem.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice
            }))
          },
          statusHistory: { create: { status: "PENDING", note: "Order placed" } },
          payment: {
            create: {
              provider: config.paymentProvider,
              amount: total,
              status: paymentStatus
            }
          }
        },
        include: { items: true, restaurant: true, address: true, statusHistory: true }
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });

      if (body.couponCode) {
        await tx.coupon.update({
          where: { code: body.couponCode.toUpperCase() },
          data: { usedCount: { increment: 1 } }
        });
      }

      return created;
    });

    res.status(201).json({ order });
  })
);

/** GET /orders - the current user's order history. */
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { customerId: req.user!.id },
      include: { items: true, restaurant: { select: { id: true, name: true } } },
      orderBy: { placedAt: "desc" }
    });
    res.json({ orders });
  })
);

/** GET /orders/:id - order detail (owner, assigned rider, or admin may also view). */
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
        restaurant: true,
        address: true,
        payment: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        rider: { include: { user: { select: { id: true, name: true, phone: true } } } }
      }
    });
    if (!order) throw notFound("Order not found");

    const { id: userId, role } = req.user!;
    const isCustomer = order.customerId === userId;
    const isOwner = order.restaurant.ownerId === userId;
    const isRider = order.rider?.userId === userId;
    if (!isCustomer && !isOwner && !isRider && role !== "ADMIN") {
      throw forbidden("You cannot view this order");
    }

    res.json({ order });
  })
);

/** GET /orders/:id/track - lightweight status/tracking payload. */
router.get(
  "/:id/track",
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        statusHistory: { orderBy: { createdAt: "asc" } },
        rider: true,
        restaurant: { select: { id: true, name: true, etaMinutes: true, lat: true, lng: true } },
        address: true
      }
    });
    if (!order) throw notFound("Order not found");
    if (order.customerId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You cannot track this order");
    }
    res.json({
      orderId: order.id,
      status: order.status,
      etaMinutes: order.restaurant.etaMinutes,
      history: order.statusHistory,
      rider: order.rider
        ? { lat: order.rider.currentLat, lng: order.rider.currentLng, vehicle: order.rider.vehicle }
        : null,
      origin:
        order.restaurant.lat != null && order.restaurant.lng != null
          ? { lat: order.restaurant.lat, lng: order.restaurant.lng }
          : null,
      destination:
        order.address?.lat != null && order.address.lng != null
          ? { lat: order.address.lat, lng: order.address.lng }
          : null
    });
  })
);

/** PATCH /orders/:id/status - restaurant/rider/admin status updates. */
router.patch(
  "/:id/status",
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    const { status, note } = req.body as z.infer<typeof statusSchema>;

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { restaurant: true, rider: true }
    });
    if (!order) throw notFound("Order not found");

    const { id: userId, role } = req.user!;
    const isOwner = order.restaurant.ownerId === userId;
    const isRider = order.rider?.userId === userId;
    if (!isOwner && !isRider && role !== "ADMIN") {
      throw forbidden("You cannot update this order");
    }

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
      },
      include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } }
    });

    res.json({ order: updated });
  })
);

/** POST /orders/:id/cancel - customer cancellation of early-stage orders. */
router.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw notFound("Order not found");
    if (order.customerId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You cannot cancel this order");
    }
    if (!["PENDING", "ACCEPTED"].includes(order.status)) {
      throw badRequest("This order can no longer be cancelled");
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        statusHistory: { create: { status: "CANCELLED", note: "Cancelled by customer" } }
      }
    });
    res.json({ order: updated });
  })
);

export default router;
