import type {
  AdminOrder,
  AdminRestaurant,
  AdminRider,
  AdminStats,
  AdminUser,
  AuthResponse,
  Cart,
  MenuItem,
  Order,
  Portal,
  Restaurant,
  RestaurantDetail,
  RiderDelivery,
  RiderNavigation,
  RiderProfile,
  RiderStats,
  StatusEvent,
  LiveTrack,
  User
} from "./types";

function query(params: Record<string, string | undefined>) {
  const entries = Object.entries(params).filter(([, value]) => value != null && value !== "");
  if (entries.length === 0) return "";
  return `?${entries.map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join("&")}`;
}

const TOKEN_KEY = "qb_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  if (options.body) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api/v1${path}`, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new Error(data?.error?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (body: { name: string; email: string; password: string; phone?: string }) =>
    request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(body) }),

  login: (body: { email: string; password: string; portal?: Portal }) =>
    request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(body) }),

  me: () => request<{ user: User }>("/auth/me"),

  restaurants: (q?: string) =>
    request<{ restaurants: Restaurant[]; total: number }>(
      `/restaurants${q ? `?q=${encodeURIComponent(q)}` : ""}`
    ),

  restaurant: (id: string) =>
    request<{ restaurant: RestaurantDetail }>(`/restaurants/${id}`),

  cart: () => request<{ cart: Cart }>("/cart"),

  addToCart: (menuItemId: string, quantity: number) =>
    request<{ cart: Cart }>("/cart/items", {
      method: "POST",
      body: JSON.stringify({ menuItemId, quantity })
    }),

  updateCartItem: (id: string, quantity: number) =>
    request<{ cart: Cart }>(`/cart/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity })
    }),

  removeCartItem: (id: string) =>
    request<{ cart: Cart }>(`/cart/items/${id}`, { method: "DELETE" }),

  clearCart: () => request<{ cart: Cart }>("/cart", { method: "DELETE" }),

  createOrder: (body: {
    addressId?: string;
    address?: {
      line1: string;
      line2?: string;
      city: string;
      postalCode?: string;
      label?: string;
      lat?: number;
      lng?: number;
    };
    paymentMethod: string;
    notes?: string;
    couponCode?: string;
  }) => request<{ order: Order }>("/orders", { method: "POST", body: JSON.stringify(body) }),

  orders: () => request<{ orders: Order[] }>("/orders"),

  order: (id: string) => request<{ order: Order }>(`/orders/${id}`),

  track: (id: string) => request<LiveTrack>(`/orders/${id}/track`),

  cancelOrder: (id: string) =>
    request<{ order: Order }>(`/orders/${id}/cancel`, { method: "POST" }),

  /* ----------------------------- Admin ----------------------------- */
  adminStats: () => request<{ stats: AdminStats }>("/admin/stats"),

  adminUsers: (params: { role?: string; q?: string } = {}) =>
    request<{ users: AdminUser[] }>(`/admin/users${query(params)}`),

  adminSetUserActive: (id: string, isActive: boolean) =>
    request<{ user: AdminUser }>(`/admin/users/${id}/active`, {
      method: "PATCH",
      body: JSON.stringify({ isActive })
    }),

  adminRiders: () => request<{ riders: AdminRider[] }>("/admin/riders"),

  adminCreateRider: (body: { name: string; email: string; phone?: string; vehicle?: string }) =>
    request<{ user: AdminUser }>("/admin/riders", { method: "POST", body: JSON.stringify(body) }),

  adminSetRiderAvailability: (id: string, isAvailable: boolean) =>
    request<{ rider: RiderProfile }>(`/admin/riders/${id}/availability`, {
      method: "PATCH",
      body: JSON.stringify({ isAvailable })
    }),

  adminRestaurants: () => request<{ restaurants: AdminRestaurant[] }>("/admin/restaurants"),

  adminCreateRestaurant: (body: {
    name: string;
    description?: string;
    address?: string;
    deliveryFee?: number;
    minOrder?: number;
    etaMinutes?: number;
    ownerId?: string;
  }) => request<{ restaurant: AdminRestaurant }>("/admin/restaurants", {
    method: "POST",
    body: JSON.stringify(body)
  }),

  adminUpdateRestaurant: (id: string, body: Record<string, unknown>) =>
    request<{ restaurant: AdminRestaurant }>(`/admin/restaurants/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),

  adminDeleteRestaurant: (id: string) =>
    request<{ ok: boolean }>(`/admin/restaurants/${id}`, { method: "DELETE" }),

  adminMenuItems: (restaurantId: string) =>
    request<{ menuItems: MenuItem[] }>(`/admin/menu-items${query({ restaurantId })}`),

  adminCreateMenuItem: (body: {
    restaurantId: string;
    name: string;
    description?: string;
    price: number;
    emoji?: string;
    isAvailable?: boolean;
  }) => request<{ menuItem: MenuItem }>("/admin/menu-items", {
    method: "POST",
    body: JSON.stringify(body)
  }),

  adminUpdateMenuItem: (id: string, body: Record<string, unknown>) =>
    request<{ menuItem: MenuItem }>(`/admin/menu-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),

  adminDeleteMenuItem: (id: string) =>
    request<{ ok: boolean }>(`/admin/menu-items/${id}`, { method: "DELETE" }),

  adminOrders: (params: { status?: string; restaurantId?: string; riderId?: string } = {}) =>
    request<{ orders: AdminOrder[] }>(`/admin/orders${query(params)}`),

  adminAssignRider: (orderId: string, riderId: string | null) =>
    request<{ order: AdminOrder }>(`/admin/orders/${orderId}/assign`, {
      method: "PATCH",
      body: JSON.stringify({ riderId })
    }),

  adminUpdateOrderStatus: (orderId: string, status: string, note?: string) =>
    request<{ order: AdminOrder }>(`/admin/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note })
    }),

  /* ----------------------------- Rider ----------------------------- */
  riderMe: () => request<{ rider: RiderProfile | null; stats: RiderStats | null }>("/rider/me"),

  riderDeliveries: () =>
    request<{ assigned: RiderDelivery[]; available: RiderDelivery[] }>("/rider/deliveries"),

  riderAccept: (id: string) =>
    request<{ order: RiderDelivery }>(`/rider/deliveries/${id}/accept`, { method: "POST" }),

  riderUpdateStatus: (id: string, status: string, note?: string) =>
    request<{ order: RiderDelivery }>(`/rider/deliveries/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note })
    }),

  riderNavigation: (id: string, coords: { lat: number; lng: number }) =>
    request<{ navigation: RiderNavigation }>(
      `/rider/deliveries/${id}/navigation${query({
        lat: String(coords.lat),
        lng: String(coords.lng)
      })}`
    ),

  riderSetAvailability: (isAvailable: boolean) =>
    request<{ rider: RiderProfile }>("/rider/availability", {
      method: "PATCH",
      body: JSON.stringify({ isAvailable })
    }),

  riderUpdateLocation: (lat: number, lng: number) =>
    request<{ rider: RiderProfile }>("/rider/location", {
      method: "PATCH",
      body: JSON.stringify({ lat, lng })
    })
};
