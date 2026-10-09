export interface GeoCoords {
  lat: number;
  lng: number;
}

/**
 * Reads the device's current position via the browser Geolocation API.
 * Resolves null when permission is denied, location services are off, or no
 * fix arrives - callers then decide how to handle the missing location.
 */
export function getCurrentPosition(options?: PositionOptions): Promise<GeoCoords | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000, ...options }
    );
  });
}

export interface ReverseGeocodeResult {
  line1?: string;
  city?: string;
  postalCode?: string;
  displayName?: string;
}

/**
 * Best-effort reverse geocoding via OpenStreetMap Nominatim (no API key needed,
 * matching the map tiles already used by the app). Returns null on failure so
 * the caller can still proceed with the raw coordinates.
 */
export async function reverseGeocode(coords: GeoCoords): Promise<ReverseGeocodeResult | null> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${coords.lat}&lon=${coords.lng}&addressdetails=1`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const address = data.address ?? {};
    const street = [address.house_number, address.road ?? address.pedestrian ?? address.neighbourhood]
      .filter(Boolean)
      .join(" ");
    const line1 = street || address.amenity || data.display_name?.split(",")[0];
    const city =
      address.city ?? address.town ?? address.village ?? address.suburb ?? address.county;
    return {
      line1,
      city,
      postalCode: address.postcode,
      displayName: data.display_name
    };
  } catch {
    return null;
  }
}
