# QuickBite — Full-Stack Food Delivery Platform Plan

> Status: Draft · Owner: _(you)_ · Last updated: 2026-10-09

## 1. Overview

QuickBite is a full-stack food delivery platform connecting **customers**, **restaurants**, and **delivery riders** through a single system. Customers browse restaurant menus, place orders, pay, and track delivery in real time. Restaurants manage menus and incoming orders. Riders accept and fulfill deliveries.

### Goals
- Let a customer go from "hungry" to "order placed" in under 3 minutes.
- Give restaurants a simple dashboard to manage menu + orders.
- Support real-time order status and delivery tracking.
- Be reliable, secure, and mobile-first.

### Non-goals (v1)
- Multi-country tax engines
- Loyalty/rewards program
- Native mobile apps (responsive web first)

---

## 2. Roles & Permissions

One login page with a **role selector** gates three portals — the API rejects signing into the wrong portal.

| Portal | Role | Description | Key capabilities |
|--------|------|-------------|------------------|
| **User** | Customer | End user ordering food | Browse, search, cart, checkout, pay, track order, order history |
| **Admin** | Admin (and Owner) | Platform operator | Manage restaurants & menus, users, riders, orders; **allocate orders to riders** |
| **Rider** | Rider | Delivers orders | View orders allocated by admin, accept, update status, mark delivered, availability toggle |

---

## 3. Core Features by Phase

### MVP (Phase 1)
- [x] Auth (register/login, JWT, password hashing) with portal role gating
- [x] Restaurant & menu catalog (categories, search, filters)
- [x] Cart + checkout
- [x] Order creation and status lifecycle
- [x] Mock/sandbox payment
- [x] Customer order history
- [x] Responsive web UI (mobile-first, installable PWA)

### Phase 2
- [ ] Real payment gateway (Stripe / Razorpay)
- [x] Restaurant/menu management (folded into the Admin portal)
- [x] Rider portal (allocated orders, accept, status updates, availability)
- [x] Admin portal (stats, all orders, **rider allocation**, restaurants/menus, users)
- [ ] Real-time order tracking (WebSockets)
- [ ] Push/email/SMS notifications

### Phase 3
- [ ] Coupons & promotions
- [ ] Ratings & reviews
- [ ] Search with geo filtering ("near me")
- [ ] Analytics dashboard for admins
- [ ] PWA / offline support

---

## 4. Tech Stack (Recommended)

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | **React + Vite** (or Next.js for SSR/SEO) | Component model, fast dev, huge ecosystem |
| Styling | **Tailwind CSS** (or plain CSS) | Rapid, consistent UI |
| State/Data | TanStack Query + Context/Zustand | Caching + simple global state |
| Backend | **Node.js + Express** (TypeScript) | Same language across stack |
| API style | REST (OpenAPI) — GraphQL optional later | Simple, well understood |
| Database | **PostgreSQL** + Prisma ORM | Relational fits orders/menus; strong typing |
| Cache/Queue | Redis + BullMQ | Sessions, rate limiting, job queues |
| Real-time | Socket.IO / WebSockets | Live order status |
| Auth | JWT access + refresh tokens; bcrypt/argon2 | Stateless, secure |
| Payments | Stripe (intl) / Razorpay (IN) | Sandbox first |
| Maps | **Leaflet + OpenStreetMap** (free, no key) | Live rider tracking; routing future |
| Media | Cloudinary / S3 | Menu images |
| Notifications | Firebase Cloud Messaging + SendGrid/Twilio | Push + email/SMS |
| Hosting | Vercel (FE) + Render/Railway/AWS (BE) + Neon (DB) | Cheap to start, scales |
| CI/CD | GitHub Actions | Automated tests + deploy |
| Testing | Vitest/Jest, React Testing Library, Supertest, Playwright | Unit → E2E |

> **Monorepo layout:** npm/pnpm workspaces with `apps/web`, `apps/api`, `packages/shared`.

---

## 5. System Architecture

```text
┌──────────────────────────────────────────────────────────────┐
│                         Clients                               │
│   Customer Web (React)   Restaurant Dashboard   Rider Portal  │
└───────────────┬──────────────────────┬───────────────┬───────┘
                │ HTTPS / REST         │ WebSocket      │
                ▼                      ▼                ▼
        ┌────────────────────────────────────────────────┐
        │              API Gateway / Express             │
        │  Auth · Rate limit · Validation · Routing      │
        └───────┬───────────┬───────────┬────────────────┘
                │           │           │
        ┌───────▼──┐  ┌─────▼────┐  ┌───▼────────┐
        │ Auth svc │  │ Order svc│  │ Catalog svc │   (modules)
        └───────┬──┘  └─────┬────┘  └───┬────────┘
                │           │           │
        ┌───────▼───────────▼───────────▼────────┐
        │        PostgreSQL (Prisma ORM)          │
        └────────────────┬────────────────────────┘
                         │
        ┌────────────────▼──────────┐   ┌──────────────┐
        │  Redis (cache/queue/sess) │   │ Object store │
        └───────────────────────────┘   └──────────────┘
                         │
        ┌────────────────▼───────────────────────────┐
        │  Workers: notifications, payment webhooks,  │
        │  delivery assignment, scheduled jobs        │
        └─────────────────────────────────────────────┘
```

---

## 6. Data Model (Entities)

```text
User            (id, name, email, phone, passwordHash, role, createdAt)
Address         (id, userId, label, line1, line2, city, postalCode, lat, lng, isDefault)
Restaurant      (id, ownerId, name, description, imageUrl, address, lat, lng, rating,
                 isOpen, deliveryFee, minOrder, etaMinutes)
Category        (id, restaurantId?, name, sortOrder)
MenuItem        (id, restaurantId, categoryId, name, description, price, imageUrl,
                 isAvailable, tags[])
Cart            (id, userId, restaurantId, createdAt)
CartItem        (id, cartId, menuItemId, quantity, unitPrice)
Order           (id, customerId, restaurantId, riderId?, addressId, status,
                 subtotal, deliveryFee, tax, discount, total, paymentStatus,
                 paymentMethod, notes, placedAt, deliveredAt)
OrderItem       (id, orderId, menuItemId, nameSnapshot, quantity, unitPrice)
Payment         (id, orderId, provider, providerRef, amount, status, createdAt)
RiderProfile    (id, userId, vehicle, isAvailable, currentLat, currentLng)
Review          (id, orderId, userId, restaurantId, rating, comment, createdAt)
Coupon          (id, code, type, value, minOrder, expiresAt, usageLimit, usedCount)
Notification    (id, userId, type, payload, isRead, createdAt)
```

### Order status lifecycle
```text
PENDING → ACCEPTED → PREPARING → READY → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED
   │                                               
   └─→ CANCELLED (customer/restaurant)      PAYMENT: PENDING → PAID / FAILED / REFUNDED
```

---

## 7. API Design (REST)

Base URL: `/api/v1` · Auth: `Authorization: Bearer <accessToken>`

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Get access + refresh token |
| POST | `/auth/refresh` | Rotate access token |
| POST | `/auth/logout` | Invalidate refresh token |
| GET  | `/auth/me` | Current user profile |

### Catalog
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/restaurants` | List/filter (query: `q`, `lat`, `lng`, `rating`) |
| GET | `/restaurants/:id` | Detail + categories + menu |
| GET | `/restaurants/:id/menu` | Menu items |
| GET | `/menu-items/:id` | Item detail |
| GET | `/categories` | Global categories |

### Cart
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/cart` | Current user cart |
| POST | `/cart/items` | Add item `{menuItemId, quantity}` |
| PATCH | `/cart/items/:id` | Update quantity |
| DELETE | `/cart/items/:id` | Remove item |
| DELETE | `/cart` | Clear cart |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/orders` | Place order from cart `{addressId, paymentMethod, couponCode?, notes?}` |
| GET | `/orders` | List my orders (paginated) |
| GET | `/orders/:id` | Order detail |
| PATCH | `/orders/:id/status` | Restaurant/rider updates status |
| POST | `/orders/:id/cancel` | Cancel order |
| GET | `/orders/:id/track` | Live status/tracking (also via WS) |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/payments/intent` | Create payment intent |
| POST | `/payments/webhook` | Provider webhook (verify signature) |

### Restaurant (owner)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/owner/restaurant` | My restaurant |
| POST/PATCH/DELETE | `/owner/menu-items` | Manage menu |
| PATCH | `/owner/menu-items/:id/availability` | Toggle availability |
| GET | `/owner/orders` | Incoming orders |

### Rider
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/rider/deliveries` | Available/assigned |
| POST | `/rider/deliveries/:id/accept` | Accept |
| PATCH | `/rider/location` | Push current location |

### WebSocket events
`order:created`, `order:status`, `rider:location`, `notification:new`

---

## 8. Frontend Screens

**Customer**
1. Landing / Home (featured, categories, search)
2. Restaurant listing (filters, sort)
3. Restaurant detail + menu
4. Item detail modal
5. Cart drawer
6. Checkout (address, payment)
7. Order confirmation
8. Order tracking (map + status timeline)
9. Order history
10. Profile / addresses
11. Auth (login/register)

**Restaurant Dashboard**: login, orders queue, menu manager, store settings, analytics
**Rider Portal**: available jobs, active delivery, map, earnings

---

## 9. Repository Structure

```text
food_application/
├─ apps/
│  ├─ web/                 # React + Vite customer app
│  │  ├─ src/{components,pages,hooks,lib,styles}
│  │  └─ index.html
│  ├─ dashboard/           # Restaurant + admin
│  └─ api/                 # Express + Prisma
│     ├─ src/{routes,controllers,services,middleware,workers}
│     ├─ prisma/schema.prisma
│     └─ tests/
├─ packages/
│  └─ shared/              # types, zod schemas, utils
├─ docs/                   # API spec, ADRs
├─ docker-compose.yml      # postgres + redis + api
└─ PLAN.md
```

---

## 10. Non-Functional Requirements

- **Performance:** API p95 < 300 ms; web LCP < 2.5 s on 4G.
- **Scalability:** Stateless API, horizontal scaling; DB indexes on hot paths.
- **Security:** HTTPS, hashed passwords, input validation (zod), rate limiting, CSRF/CORS policy, secrets in env/manager, OWASP top-10 review.
- **Reliability:** Idempotent order creation, payment webhook verification, retries with backoff, structured logging + error monitoring (Sentry).
- **Accessibility:** WCAG 2.1 AA, keyboard nav, semantic HTML.
- **Observability:** request logs, metrics, health endpoints.
- **Compliance:** PCI via provider (never store card data), GDPR-ready data deletion.

---

## 11. Milestones

| # | Milestone | Deliverable | Est. |
|---|-----------|-------------|------|
| 0 | Setup | Monorepo, CI, docker-compose, base UI | 2 days |
| 1 | Auth | Register/login/refresh, roles | 3 days |
| 2 | Catalog | Restaurants, menu, search, filters | 4 days |
| 3 | Cart & Checkout | Cart, checkout form, order creation | 4 days |
| 4 | Payments | Sandbox integration + webhook | 3 days |
| 5 | Order lifecycle | Status flow, customer tracking | 4 days |
| 6 | Restaurant dash | Menu + order management | 5 days |
| 7 | Rider portal | Delivery workflow + live location | 5 days |
| 8 | Notifications | Email/SMS/push + queues | 3 days |
| 9 | Hardening | Tests, monitoring, a11y, perf | 4 days |

---

## 12. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Payment failures/duplicates | High | Idempotency keys, webhook verification, retries |
| Real-time scaling | Med | Managed pub/sub, sticky-free WS, Redis adapter |
| Delivery assignment disputes | Med | Audit trail, timestamps, status history |
| Geo/address accuracy | Med | Maps autocomplete + manual pin |
| Security breach | High | Validation, least privilege, secret management |

---

## 13. Immediate Next Steps

1. Confirm stack choice (React + Express + Postgres + Prisma).
2. Initialize monorepo + `docker-compose` (Postgres, Redis).
3. Model `schema.prisma` for Phase 1 entities.
4. Scaffold customer web app with the existing vanilla starter as the visual base.
5. Implement Auth + Catalog APIs, then wire the cart/checkout to real endpoints.
