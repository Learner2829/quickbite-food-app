import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { config } from "../config";
import { asyncHandler } from "../utils/asyncHandler";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { badRequest, forbidden, notFound } from "../utils/errors";

const router = Router();

const intentSchema = z.object({ orderId: z.string().min(1) });
const webhookSchema = z.object({
  orderId: z.string().min(1),
  providerRef: z.string().optional(),
  status: z.enum(["PAID", "FAILED"]).default("PAID")
});

/**
 * POST /payments/intent
 * Creates a (mock) payment intent. Swap the body for a real gateway call
 * (Stripe PaymentIntent / Razorpay Order) without changing the API contract.
 */
router.post(
  "/intent",
  requireAuth,
  validate(intentSchema),
  asyncHandler(async (req, res) => {
    const { orderId } = req.body as z.infer<typeof intentSchema>;
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw notFound("Order not found");
    if (order.customerId !== req.user!.id) throw forbidden("Not your order");

    const clientSecret = `mock_secret_${order.id}`;
    res.json({
      provider: config.paymentProvider,
      amount: order.total,
      currency: "USD",
      clientSecret
    });
  })
);

/** POST /payments/webhook - gateway callback (mock implementation). */
router.post(
  "/webhook",
  validate(webhookSchema),
  asyncHandler(async (req, res) => {
    const { orderId, providerRef, status } = req.body as z.infer<typeof webhookSchema>;
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw badRequest("Unknown order");

    await prisma.$transaction([
      prisma.payment.update({
        where: { orderId: order.id },
        data: { status, providerRef }
      }),
      prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: status }
      })
    ]);

    res.json({ received: true });
  })
);

export default router;
