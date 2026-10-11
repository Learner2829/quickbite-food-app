// One-shot product importer: QUICKBITE_DATA.products_single (MySQL/MariaDB) -> QuickBite (SQLite).
//
// Reads only the relevant columns, downloads every product image into
// apps/web/public/images/products/, and creates a "Startup" restaurant with
// its products as MenuItems grouped into Categories.
//
// Usage:  npm run import:products -w @quickbite/api
// Env:    MYSQL_BIN (default C:\xampp\mysql\bin\mysql.exe), PRODUCT_DB, PRODUCT_TABLE

import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile, access } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const prisma = new PrismaClient();

const MYSQL_BIN = process.env.MYSQL_BIN ?? "C:\\xampp\\mysql\\bin\\mysql.exe";
const DB = process.env.PRODUCT_DB ?? "quickbite_data";
const TABLE = process.env.PRODUCT_TABLE ?? "products_single";
const IMAGE_DIR = resolve(__dirname, "../../web/public/images/products");

// Only these columns are relevant; everything else in products_single is dropped.
const SANITIZE =
  "REPLACE(REPLACE(REPLACE(IFNULL(short_description_text, ''), '\\t', ' '), '\\r', ' '), '\\n', ' ')";

/* istanbul ignore next */
function mysql(args: string[]): string {
  try {
    return execFileSync(MYSQL_BIN, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch (err) {
    const e = err as { message?: string };
    if (e.message?.includes("ENOENT")) {
      return execFileSync("mysql", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    }
    throw err;
  }
}

interface RawProduct {
  id: string;
  slug: string;
  name: string;
  price: string;
  category: string;
  description: string;
  imageUrl: string;
  inStock: string;
}

/** Quotes an identifier (trusted, from env/config) for MySQL. */
/* istanbul ignore next */
function q(value: string): string {
  return `\`${value.replace(/`/g, "``")}\``;
}

function queryProducts(): RawProduct[] {
  // `description` is an alias to a sanitized, tab/newline-free string so the
  // batch TSV output (tab separated) stays one row per product.
  const sql = [
    "SELECT",
    "  id, IFNULL(slug, '') AS slug, name,",
    "  COALESCE(NULLIF(price, 0), tag_price) AS price,",
    "  IFNULL(category, '') AS category,",
    `  ${SANITIZE} AS description,`,
    "  IFNULL(image_url, '') AS image_url, in_stock",
    `FROM ${q(TABLE)}`,
    "ORDER BY id"
  ].join("\n");
  const out = mysql(["-u", "root", "-h", "localhost", "-N", "-B", "--raw", "-D", DB, "-e", sql]);
  return out
    .trim()
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const [id, slug, name, price, category, description, imageUrl, inStock] =
        line.replace(/\r/g, "").split("\t");
      return { id, slug, name, price, category, description, imageUrl, inStock };
    });
}

const imageExt = (url: string): string => {
  try {
    const ext = extname(new URL(url).pathname).toLowerCase();
    return /\.(jpe?g|png|webp|gif)$/.test(ext) ? ext : ".jpg";
  } catch {
    return ".jpg";
  }
};

async function downloadImage(url: string, base: string): Promise<string | null> {
  if (!url) return null;
  const filename = `${base}${imageExt(url)}`;
  const dest = join(IMAGE_DIR, filename);
  const localUrl = `/images/products/${filename}`;

  try {
    await access(dest);
    return localUrl; // already downloaded
  } catch {
    /* continue */
  }

  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (QuickBite product import)" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    await mkdir(IMAGE_DIR, { recursive: true });
    await writeFile(dest, buffer);
    return localUrl;
  } catch (err) {
    console.warn(`  ! could not download ${url} - ${(err as Error).message}`);
    return null;
  }
}

const safeSlug = (slug: string, id: string): string => {
  const cleaned = slug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `product-${id}`;
};

async function main() {
  console.log("📦  Importing products from QUICKBITE_DATA.products_single...");
  const rows = queryProducts();
  console.log(`    ${rows.length} products read from MySQL.`);

  const owner =
    (await prisma.user.findFirst({ where: { role: "OWNER" } })) ??
    (await prisma.user.findFirst({ where: { role: "ADMIN" } }));
  if (!owner) throw new Error("No owner/admin user exists to own the restaurant");

  // Idempotent: drop any previously imported "Startup" restaurant + its data.
  const existing = await prisma.restaurant.findFirst({ where: { name: "Startup" } });
  if (existing) {
    await prisma.$transaction([
      prisma.menuItem.deleteMany({ where: { restaurantId: existing.id } }),
      prisma.category.deleteMany({ where: { restaurantId: existing.id } }),
      prisma.restaurant.delete({ where: { id: existing.id } })
    ]);
    console.log("    Removed previous 'Startup' restaurant (idempotent re-import).");
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      name: "Startup",
      ownerId: owner.id,
      description: "Fresh seafood & fish — imported from QUICKBITE_DATA.products_single.",
      address: "Fish Market, Ellisbridge, Ahmedabad, Gujarat 380006",
      lat: 23.0225,
      lng: 72.5714,
      rating: 4.5,
      deliveryFee: 2.99,
      minOrder: 10,
      etaMinutes: 45,
      isOpen: true
    }
  });

  const categoryNames = [...new Set(rows.map((row) => row.category).filter(Boolean))].sort();
  const categories: Record<string, string> = {};
  for (let i = 0; i < categoryNames.length; i++) {
    const created = await prisma.category.create({
      data: { restaurantId: restaurant.id, name: categoryNames[i], sortOrder: i }
    });
    categories[categoryNames[i]] = created.id;
  }
  console.log(`    ${categoryNames.length} categories created: ${categoryNames.join(", ")}`);

  await mkdir(IMAGE_DIR, { recursive: true });

  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    const price = Number(row.price);
    const available = row.inStock === "1";
    try {
      const imageUrl = await downloadImage(
        row.imageUrl,
        safeSlug(row.slug || "", row.id)
      );
      await prisma.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          categoryId: row.category ? categories[row.category] : null,
          name: row.name,
          description: row.description || null,
          price: price > 0 ? price : 0,
          imageUrl,
          emoji: "🐟",
          isAvailable: available,
          tags: row.category
        }
      });
      created++;
    } catch (err) {
      console.warn(`  ! skipped "${row.name}" - ${(err as Error).message}`);
      skipped++;
    }
  }

  console.log("✅  Import complete.");
  console.log(`    Restaurant: ${restaurant.name} (${restaurant.id})`);
  console.log(`    Menu items created: ${created}, skipped: ${skipped}`);
  console.log(`    Images: ${IMAGE_DIR}`);
}

main()
  .catch((error) => {
    console.error("Import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });