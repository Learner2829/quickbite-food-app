export interface Address {
  id: string;
  label?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  postalCode?: string | null;
  lat?: number | null;
  lng?: number | null;
  isDefault?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  isActive?: boolean;
  addresses?: Address[];
}

export interface Restaurant {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  address?: string | null;
  rating: number;
  isOpen: boolean;
  deliveryFee: number;
  minOrder: number;
  etaMinutes: number;
  menuItemCount?: number;
  categoryCount?: number;
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId?: string | null;
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  emoji?: string | null;
  isAvailable: boolean;
  tags?: string;
}

export interface RestaurantDetail extends Restaurant {
  categories: Category[];
  menuItems: MenuItem[];
}

export interface CartItem {
  id: string;
  menuItemId: string;
  quantity: number;
  unitPrice: number;
  name: string;
  imageUrl?: string | null;
  emoji?: string | null;
  isAvailable: boolean;
  lineTotal: number;
}

export interface Cart {
  id: string | null;
  restaurantId: string | null;
  restaurant: { id: string; name: string; deliveryFee: number; minOrder: number } | null;
  items: CartItem[];
  subtotal: number;
  count: number;
}

export interface OrderItem {
  id: string;
  nameSnapshot: string;
  quantity: number;
  unitPrice: number;
}

export interface StatusEvent {
  id: string;
  status: string;
  note?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  status: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  notes?: string | null;
  placedAt: string;
  items: OrderItem[];
  restaurant?: { id: string; name: string };
  statusHistory?: StatusEvent[];
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

/* ----------------------------- Admin ----------------------------- */

export type Portal = "USER" | "RIDER" | "ADMIN";

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  activeOrders: number;
  activeRiders: number;
  totalRiders: number;
  totalRestaurants: number;
  totalUsers: number;
  revenue: number;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface AdminRider {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone?: string | null;
  vehicle: string;
  isAvailable: boolean;
  currentLat?: number | null;
  currentLng?: number | null;
  assignedCount: number;
  totalDeliveries: number;
}

export interface AdminRestaurant {
  id: string;
  name: string;
  description?: string | null;
  address?: string | null;
  rating: number;
  isOpen: boolean;
  deliveryFee: number;
  minOrder: number;
  etaMinutes: number;
  owner?: { id: string; name: string; email: string } | null;
  _count?: { menuItems: number; orders: number };
}

export interface AdminOrder {
  id: string;
  status: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  notes?: string | null;
  placedAt: string;
  items: OrderItem[];
  customer?: { id: string; name: string; phone?: string | null } | null;
  restaurant?: { id: string; name: string } | null;
  rider?: { id: string; user: { name: string } } | null;
}

/* ----------------------------- Rider ----------------------------- */

export interface RiderProfile {
  id: string;
  userId: string;
  vehicle: string;
  isAvailable: boolean;
  currentLat?: number | null;
  currentLng?: number | null;
}

export interface RiderStats {
  assigned: number;
  delivered: number;
  total: number;
}

export interface RiderDelivery {
  id: string;
  status: string;
  total: number;
  deliveryFee: number;
  paymentMethod: string;
  paymentStatus: string;
  notes?: string | null;
  placedAt: string;
  items: OrderItem[];
  restaurant?: { id: string; name: string; address?: string | null; lat?: number | null; lng?: number | null } | null;
  address?: Address | null;
  customer?: { id: string; name: string; phone?: string | null } | null;
}

/** Server-authorized delivery route returned by GET /rider/deliveries/:id/navigation. */
export interface RiderNavigation {
  orderId: string;
  status: string;
  travelMode: string;
  origin: { lat: number; lng: number } | null;
  pickup: { lat?: number | null; lng?: number | null; address?: string | null } | null;
  drop: { lat?: number | null; lng?: number | null; address?: string | null } | null;
  webUrl: string;
  appUrl: string;
}

/* ----------------------------- Live tracking ----------------------------- */

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface LiveTrack {
  orderId: string;
  status: string;
  etaMinutes: number;
  history: StatusEvent[];
  rider: { lat: number | null; lng: number | null; vehicle?: string | null } | null;
  origin: GeoPoint | null;
  destination: GeoPoint | null;
}
