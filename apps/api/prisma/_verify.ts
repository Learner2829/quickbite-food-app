import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
(async () => {
  const r = await p.menuItem.count({ where: { restaurant: { name: "Startup" } } });
  const a = await p.menuItem.count({ where: { restaurant: { name: "Startup" }, isAvailable: true } });
  const u = await p.menuItem.count({ where: { restaurant: { name: "Startup" }, isAvailable: false } });
  const i = await p.menuItem.count({ where: { restaurant: { name: "Startup" }, imageUrl: { not: null } } });
  console.log("items:", r, "| available:", a, "| unavailable:", u, "| withImage:", i);
  await p.$disconnect();
})();