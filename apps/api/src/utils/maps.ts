// Google Maps deep-link builders.
//
// The whole point of this module is that URL construction is pure and testable:
// no Express, no Prisma, no `window`. Callers hand it plain places and it hands
// back ready-to-open URLs.
//
// Google Maps URL semantics (official Maps URLs API):
//   https://developers.google.com/maps/documentation/urls/get-started
//   /dir/?api=1&origin=...&destination=...&waypoints=...&travelmode=...
//   - The LAST place (destination) is the drop-off. `waypoints` are the stops
//     in between, so for us: origin=current, waypoints=restaurant, destination=customer.
//   - Coordinates are written "lat,lng" and the comma must stay literal.
//   - `travelmode` is driving|walking|bicycling|transit (the old `!3e9` was invalid).

export type LatLng = { lat: number; lng: number };

/** A place we can route to: coordinates, an object that may carry either, or a raw address. */
export type PlaceInput =
  | LatLng
  | { lat?: number | null; lng?: number | null; address?: string | null }
  | string
  | null
  | undefined;

export type TravelMode = "driving" | "walking" | "bicycling" | "transit" | "two-wheeler";

export interface BuildMapsDirUrlOptions {
  travelMode?: TravelMode;
  /** Origin used when the caller has no GPS fix. Defaults to Google's literal token. */
  fallbackOrigin?: string;
}

export interface MapsRoute {
  /** URL-encoded origin, or the literal "Current+Location" token. */
  origin: string;
  /** URL-encoded pickup (restaurant) or null when it should be skipped. */
  waypoint: string | null;
  /** URL-encoded final destination (customer). */
  destination: string;
  travelMode: TravelMode;
}

export const CURRENT_LOCATION = "Current+Location";
export const MAPS_DIR_BASE = "https://www.google.com/maps/dir/";
export const MAPS_APP_SCHEME = "comgooglemaps://";

/**
 * Picks a Google Maps travel mode from the rider's vehicle.
 * Delivery riders default to "two-wheeler" (motorised scooter/bike) rather than
 * "driving" so Maps does not default to a car.
 */
export function travelModeForVehicle(vehicle?: string | null): TravelMode {
  const value = (vehicle ?? "").toLowerCase();
  // Check motorised two-wheelers first: "motorcycle" also contains "cycle".
  if (/motor|scooter|moped|two[- ]?wheel|bike/.test(value)) return "two-wheeler";
  if (/bicycle|cycle/.test(value)) return "bicycling";
  if (/walk|foot/.test(value)) return "walking";
  if (/car|van|truck|auto|taxi/.test(value)) return "driving";
  return "two-wheeler"; // delivery default: never assume a car
}

function isLatLng(value: unknown): value is LatLng {
  const point = value as Partial<LatLng> | null;
  return (
    !!point &&
    typeof point === "object" &&
    typeof point.lat === "number" &&
    Number.isFinite(point.lat) &&
    typeof point.lng === "number" &&
    Number.isFinite(point.lng)
  );
}

/**
 * Turns any supported place into a URL-safe string.
 * Coordinates keep their comma ("23.03,72.55"); addresses are fully encoded.
 * Returns null when the place carries no usable location.
 */
export function encodePlace(place: PlaceInput): string | null {
  if (place == null) return null;

  if (typeof place === "string") {
    const trimmed = place.trim();
    return trimmed ? encodeURIComponent(trimmed) : null;
  }

  if (isLatLng(place)) {
    // Do NOT encode the comma between lat and lng - Google requires "lat,lng".
    return `${place.lat},${place.lng}`;
  }

  const withCoords = place as { lat?: number | null; lng?: number | null; address?: string | null };
  if (
    typeof withCoords.lat === "number" &&
    Number.isFinite(withCoords.lat) &&
    typeof withCoords.lng === "number" &&
    Number.isFinite(withCoords.lng)
  ) {
    return `${withCoords.lat},${withCoords.lng}`;
  }

  if (typeof withCoords.address === "string" && withCoords.address.trim()) {
    return encodeURIComponent(withCoords.address.trim());
  }

  return null;
}

/**
 * Resolves origin / pickup / drop into an ordered route.
 * - Origin falls back to "Current+Location" when no GPS fix is available.
 * - If the customer (drop) is unusable we still route to the restaurant.
 * - A waypoint identical to the destination is dropped to avoid a zero-length leg.
 * Throws when there is no destination at all.
 */
export function resolveMapsRoute(
  origin: PlaceInput,
  pickup: PlaceInput,
  drop: PlaceInput,
  opts: BuildMapsDirUrlOptions = {}
): MapsRoute {
  const travelMode = opts.travelMode ?? "driving";
  const encodedOrigin = encodePlace(origin) ?? opts.fallbackOrigin ?? CURRENT_LOCATION;
  const encodedPickup = encodePlace(pickup);
  const encodedDrop = encodePlace(drop);

  const destination = encodedDrop ?? encodedPickup;
  if (!destination) {
    throw new Error("A destination (customer or restaurant) is required to build a route");
  }

  const waypoint = encodedPickup && encodedPickup !== destination ? encodedPickup : null;

  return { origin: encodedOrigin, waypoint, destination, travelMode };
}

/**
 * Pure Google Maps directions URL builder.
 * Order is always currentLocation -> restaurant (waypoint) -> customer (destination).
 */
export function buildMapsDirUrl(
  origin: PlaceInput,
  pickup: PlaceInput,
  drop: PlaceInput,
  opts: BuildMapsDirUrlOptions = {}
): string {
  const route = resolveMapsRoute(origin, pickup, drop, opts);
  const parts = [
    "api=1",
    `origin=${route.origin}`,
    route.waypoint ? `waypoints=${route.waypoint}` : null,
    `destination=${route.destination}`,
    `travelmode=${route.travelMode}`
  ].filter(Boolean);

  return `${MAPS_DIR_BASE}?${parts.join("&")}`;
}

/**
 * Native Google Maps app URL (iOS `comgooglemaps://`). Kept as a fallback for
 * platforms where the https universal link does not hand off to the app.
 */
export function buildMapsAppUrl(
  origin: PlaceInput,
  pickup: PlaceInput,
  drop: PlaceInput,
  opts: BuildMapsDirUrlOptions = {}
): string {
  const route = resolveMapsRoute(origin, pickup, drop, opts);
  const params = [`saddr=${route.origin}`, `daddr=${route.destination}`];
  if (route.waypoint) params.push(`waypoints=${route.waypoint}`);
  // The iOS `comgooglemaps://` scheme only understands driving|transit|walking.
  const appMode =
    route.travelMode === "walking" || route.travelMode === "transit"
      ? route.travelMode
      : "driving";
  params.push(`directionsmode=${appMode}`);
  return `${MAPS_APP_SCHEME}?${params.join("&")}`;
}
