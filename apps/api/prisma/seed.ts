import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type SeedItem = {
  name: string;
  description: string;
  price: number;
  category: string;
  emoji: string;
};

const KITCHEN_MENU: SeedItem[] = [
  { name: "Margherita Pizza", description: "Wood-fired base, San Marzano tomatoes, mozzarella and basil.", price: 10.5, category: "Pizza", emoji: "🍕" },
  { name: "Pepperoni Pizza", description: "Spicy pepperoni and a generous layer of cheese.", price: 12.0, category: "Pizza", emoji: "🍕" },
  { name: "Classic Cheeseburger", description: "Beef patty, cheddar, lettuce, tomato and house sauce.", price: 8.9, category: "Burgers", emoji: "🍔" },
  { name: "Veggie Burger", description: "Plant-based patty with avocado, pickles and smoky mayo.", price: 8.5, category: "Burgers", emoji: "🍔" },
  { name: "Chicken Caesar Salad", description: "Grilled chicken, romaine, croutons and Caesar dressing.", price: 7.75, category: "Salads", emoji: "🥗" },
  { name: "Greek Salad", description: "Feta, olives, cucumber, tomato and red onion.", price: 6.95, category: "Salads", emoji: "🥗" },
  { name: "Tiramisu", description: "Espresso-soaked ladyfingers with mascarpone cream.", price: 5.5, category: "Desserts", emoji: "🍰" },
  { name: "Fresh Lemonade", description: "House-made lemonade with a hint of mint.", price: 3.25, category: "Drinks", emoji: "🥤" }
];

const SUSHI_MENU: SeedItem[] = [
  { name: "Salmon Nigiri (8 pc)", description: "Fresh salmon over seasoned sushi rice.", price: 13.5, category: "Sushi", emoji: "🍣" },
  { name: "California Roll", description: "Crab, avocado and cucumber rolled in rice and seaweed.", price: 9.75, category: "Sushi", emoji: "🍣" },
  { name: "Spicy Tuna Roll", description: "Tuna, chilli mayo and spring onion.", price: 11.25, category: "Sushi", emoji: "🍣" },
  { name: "Miso Soup", description: "Traditional soybean soup with tofu and seaweed.", price: 3.5, category: "Sides", emoji: "🍲" },
  { name: "Green Tea", description: "Hot Japanese sencha tea.", price: 2.75, category: "Drinks", emoji: "🍵" }
];

async function createMenu(restaurantId: string, items: SeedItem[]) {
  const categoryNames = [...new Set(items.map((i) => i.category))];
  const categoryIds = new Map<string, string>();
  for (let i = 0; i < categoryNames.length; i++) {
    const category = await prisma.category.create({
      data: { restaurantId, name: categoryNames[i], sortOrder: i }
    });
    categoryIds.set(categoryNames[i], category.id);
  }
  for (const item of items) {
    await prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: categoryIds.get(item.category) ?? null,
        name: item.name,
        description: item.description,
        price: item.price,
        emoji: item.emoji,
        isAvailable: true
      }
    });
  }
}

async function main() {
  console.log("🌱  Seeding QuickBite database...");

  // Wipe domain data (idempotent re-seed). Order respects FK dependencies.
  await prisma.statusEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.review.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.category.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.riderProfile.deleteMany();
  await prisma.address.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("password123", 10);

  const owner = await prisma.user.create({
    data: { name: "Rahul Shah", email: "owner@quickbite.dev", passwordHash, phone: "+91 98250 10000", role: "OWNER" }
  });
  const owner2 = await prisma.user.create({
    data: { name: "Priya Patel", email: "owner2@quickbite.dev", passwordHash, phone: "+91 98980 20000", role: "OWNER" }
  });
  const customer = await prisma.user.create({
    data: {
      name: "Priyanka Mehta",
      email: "customer@quickbite.dev",
      passwordHash,
      phone: "+91 98765 43210",
      role: "CUSTOMER",
      addresses: {
        create: {
          label: "Home",
          line1: "17, Law Garden Road, Ellisbridge",
          city: "Ahmedabad",
          postalCode: "380006",
          lat: 23.0295,
          lng: 72.5682,
          isDefault: true
        }
      }
    }
  });
  const rider = await prisma.user.create({
    data: { name: "Rohit Sharma", email: "rider@quickbite.dev", passwordHash, phone: "+91 98250 80000", role: "RIDER" }
  });
  const rider2 = await prisma.user.create({
    data: { name: "Neha Patel", email: "rider2@quickbite.dev", passwordHash, phone: "+91 98980 90000", role: "RIDER" }
  });
  await prisma.user.create({
    data: { name: "Platform Admin", email: "admin@quickbite.dev", passwordHash, role: "ADMIN" }
  });

  const rider1Profile = await prisma.riderProfile.create({
    data: { userId: rider.id, vehicle: "Scooter", isAvailable: true, currentLat: 23.0449, currentLng: 72.5945 }
  });
  const rider2Profile = await prisma.riderProfile.create({
    data: { userId: rider2.id, vehicle: "Bicycle", isAvailable: true, currentLat: 23.036, currentLng: 72.507 }
  });

  const kitchen = await prisma.restaurant.create({
    data: {
      ownerId: owner.id,
      name: "QuickBite Kitchen",
      description: "Comfort classics, wood-fired pizza and fresh salads.",
      address: "CG Road, Navrangpura, Ahmedabad, Gujarat 380009",
      lat: 23.0328,
      lng: 72.556,
      rating: 4.7,
      deliveryFee: 2.99,
      minOrder: 10,
      etaMinutes: 30,
      isOpen: true
    }
  });
  await createMenu(kitchen.id, KITCHEN_MENU);

  const sushi = await prisma.restaurant.create({
    data: {
      ownerId: owner2.id,
      name: "Sakura Sushi House",
      description: "Fresh hand-rolled sushi and Japanese favourites.",
      address: "S.G. Highway, Satellite, Ahmedabad, Gujarat 380054",
      lat: 23.0356,
      lng: 72.5065,
      rating: 4.5,
      deliveryFee: 3.5,
      minOrder: 15,
      etaMinutes: 40,
      isOpen: true
    }
  });
  await createMenu(sushi.id, SUSHI_MENU);

  await prisma.coupon.create({
    data: { code: "WELCOME10", type: "PERCENT", value: 10, minOrder: 15, usageLimit: 100 }
  });

  // --- sample orders so the admin & rider dashboards are not empty ---
  const kitchenDbItems = await prisma.menuItem.findMany({ where: { restaurantId: kitchen.id } });
  const sushiDbItems = await prisma.menuItem.findMany({ where: { restaurantId: sushi.id } });
  const address = await prisma.address.findFirst({ where: { userId: customer.id } });

  const pick = (items: typeof kitchenDbItems, name: string) => {
    const found = items.find((item) => item.name === name);
    if (!found) throw new Error(`Seed menu item not found: ${name}`);
    return found;
  };
  const round2 = (n: number) => Math.round(n * 100) / 100;

  async function makeOrder(options: {
    restaurant: { id: string; deliveryFee: number };
    selections: { item: { id: string; name: string; price: number }; qty: number }[];
    status: string;
    riderProfileId?: string | null;
    minutesAgo: number;
  }) {
    const { restaurant, selections, status, riderProfileId = null, minutesAgo } = options;
    const subtotal = round2(selections.reduce((sum, x) => sum + x.item.price * x.qty, 0));
    const deliveryFee = restaurant.deliveryFee;
    const tax = round2(subtotal * 0.08);
    const total = round2(subtotal + deliveryFee + tax);
    const placedAt = new Date(Date.now() - minutesAgo * 60000);
    return prisma.order.create({
      data: {
        customerId: customer.id,
        restaurantId: restaurant.id,
        addressId: address?.id ?? null,
        riderId: riderProfileId,
        status,
        subtotal,
        deliveryFee,
        tax,
        total,
        paymentStatus: status === "DELIVERED" ? "PAID" : "PENDING",
        paymentMethod: "Cash on delivery",
        placedAt,
        deliveredAt: status === "DELIVERED" ? new Date() : null,
        items: {
          create: selections.map((x) => ({
            menuItemId: x.item.id,
            nameSnapshot: x.item.name,
            quantity: x.qty,
            unitPrice: x.item.price
          }))
        },
        statusHistory: { create: { status, note: "Seeded order", createdAt: placedAt } },
        payment: {
          create: {
            provider: "mock",
            amount: total,
            status: status === "DELIVERED" ? "PAID" : "PENDING"
          }
        }
      }
    });
  }

  // Unassigned - waiting for the admin to allocate a rider.
  await makeOrder({
    restaurant: kitchen,
    selections: [
      { item: pick(kitchenDbItems, "Margherita Pizza"), qty: 1 },
      { item: pick(kitchenDbItems, "Fresh Lemonade"), qty: 2 }
    ],
    status: "PENDING",
    minutesAgo: 10
  });

  // Approved by the admin and allocated to rider 1 - the Navigate button demo.
  await makeOrder({
    restaurant: kitchen,
    selections: [
      { item: pick(kitchenDbItems, "Pepperoni Pizza"), qty: 1 },
      { item: pick(kitchenDbItems, "Tiramisu"), qty: 2 }
    ],
    status: "ASSIGNED",
    riderProfileId: rider1Profile.id,
    minutesAgo: 6
  });

  // Assigned to rider 1, still being prepared.
  await makeOrder({
    restaurant: kitchen,
    selections: [{ item: pick(kitchenDbItems, "Classic Cheeseburger"), qty: 2 }],
    status: "PREPARING",
    riderProfileId: rider1Profile.id,
    minutesAgo: 22
  });

  // Assigned to rider 2, out for delivery.
  await makeOrder({
    restaurant: kitchen,
    selections: [
      { item: pick(kitchenDbItems, "Tiramisu"), qty: 1 },
      { item: pick(kitchenDbItems, "Greek Salad"), qty: 1 }
    ],
    status: "OUT_FOR_DELIVERY",
    riderProfileId: rider2Profile.id,
    minutesAgo: 40
  });

  // Completed delivery by rider 1.
  await makeOrder({
    restaurant: sushi,
    selections: [
      { item: pick(sushiDbItems, "California Roll"), qty: 2 },
      { item: pick(sushiDbItems, "Miso Soup"), qty: 1 }
    ],
    status: "DELIVERED",
    riderProfileId: rider1Profile.id,
    minutesAgo: 200
  });

  console.log("✅  Seed complete.");
  console.log("    Customer: customer@quickbite.dev / password123");
  console.log("    Owner:    owner@quickbite.dev    / password123");
  console.log("    Rider:    rider@quickbite.dev    / password123");
  console.log("    Admin:    admin@quickbite.dev    / password123");
  console.log(`    Address for ${customer.name}: 17, Law Garden Road, Ahmedabad`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
