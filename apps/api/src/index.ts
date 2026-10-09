import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./prisma";

const app = createApp();

const server = app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`\n🍔  QuickBite API ready at http://localhost:${config.port}`);
  // eslint-disable-next-line no-console
  console.log(`    Health:  http://localhost:${config.port}/api/v1/health`);
  // eslint-disable-next-line no-console
  console.log(`    Env:     ${config.env}\n`);
});

async function shutdown(signal: string) {
  // eslint-disable-next-line no-console
  console.log(`\n${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
