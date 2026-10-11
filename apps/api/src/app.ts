import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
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

// When the web app has been built, the API also serves it (same origin),
// which is what the Android APK uses: http://<host>:4000
const WEB_DIST = resolve(__dirname, "../../web/dist");
const hasWebDist = existsSync(resolve(WEB_DIST, "index.html"));

export function createApp() {
  const app = express();

  // CSP is disabled so the built React app can use inline style attributes.
  app.use(helmet({ contentSecurityPolicy: false }));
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

  if (hasWebDist) {
    app.use(express.static(WEB_DIST));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(resolve(WEB_DIST, "index.html"));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
