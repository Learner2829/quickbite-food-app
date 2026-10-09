import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config } from "./config";
import { errorHandler, notFoundHandler } from "./middleware/error";

import authRoutes from "./modules/auth.routes";
import catalogRoutes from "./modules/restaurants.routes";
import cartRoutes from "./modules/cart.routes";
import orderRoutes from "./modules/orders.routes";
import ownerRoutes from "./modules/owner.routes";
import riderRoutes from "./modules/rider.routes";
import adminRoutes from "./modules/admin.routes";
import paymentRoutes from "./modules/payments.routes";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  if (config.env !== "test") app.use(morgan("dev"));

  const health = (_req: express.Request, res: express.Response) =>
    res.json({ status: "ok", service: "quickbite-api", time: new Date().toISOString() });

  app.get("/health", health);
  app.get("/api/v1/health", health);

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1", catalogRoutes);
  app.use("/api/v1/cart", cartRoutes);
  app.use("/api/v1/orders", orderRoutes);
  app.use("/api/v1/owner", ownerRoutes);
  app.use("/api/v1/rider", riderRoutes);
  app.use("/api/v1/admin", adminRoutes);
  app.use("/api/v1/payments", paymentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
