import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { formatDate, money, orderStatusLabel, statusClass } from "../../format";
import { getCurrentPosition } from "../../geo";
import type {
  Address,
  RiderDelivery,
  RiderNavigation,
  RiderProfile,
  RiderStats
} from "../../types";

const formatAddress = (address?: Address | null) => {
  if (!address) return "No address on file";
  return [address.line1, address.line2, address.city, address.postalCode]
    .filter(Boolean)
    .join(", ");
};

/** Orders for which the server exposes (and authorizes) a navigation route. */
const NAVIGATABLE_STATUSES = ["APPROVED", "ASSIGNED"];

const nextAction = (status: string): { label: string; to: string } | null => {
  if (["PENDING", "APPROVED", "ASSIGNED", "ACCEPTED", "PREPARING", "READY"].includes(status)) {
    return { label: "Mark picked up", to: "PICKED_UP" };
  }
  if (status === "PICKED_UP") return { label: "Start delivery", to: "OUT_FOR_DELIVERY" };
  if (status === "OUT_FOR_DELIVERY") return { label: "Mark delivered", to: "DELIVERED" };
  return null;
};

/**
 * Opens Google Maps. The official https URL is a universal link and hands off
 * to the native app on mobile; if that does not happen we try the `comgooglemaps://`
 * deep-link, then finally fall back to the browser URL.
 */
function openGoogleMaps(navigation: RiderNavigation) {
  const isMobile =
    typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (!isMobile) {
    window.open(navigation.webUrl, "_blank", "noopener,noreferrer");
    return;
  }

  const fallback = window.setTimeout(() => {
    if (document.visibilityState === "visible") {
      window.location.href = navigation.webUrl;
    }
  }, 1500);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "hidden") window.clearTimeout(fallback);
    },
    { once: true }
  );
  window.location.href = navigation.appUrl;
}


export function RiderDashboard() {
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [stats, setStats] = useState<RiderStats | null>(null);
  const [assigned, setAssigned] = useState<RiderDelivery[]>([]);
  const [available, setAvailable] = useState<RiderDelivery[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [locMode, setLocMode] = useState<"live" | "sim" | "off">("off");
  const assignedRef = useRef<RiderDelivery[]>([]);
  const simRef = useRef<{ key: string; start: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const [me, deliveries] = await Promise.all([api.riderMe(), api.riderDeliveries()]);
      setRider(me.rider);
      setStats(me.stats);
      setAssigned(deliveries.assigned);
      setAvailable(deliveries.available);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  // Keep a ref of the latest delivery list for the location streamer.
  useEffect(() => {
    assignedRef.current = assigned;
  }, [assigned]);

  // Live location sharing: post a position every 4s while on an active delivery.
  // Uses the phone's GPS when available, otherwise simulates movement along
  // the route (restaurant -> drop-off) so the demo works without a GPS fix.
  const activeDelivery = assigned.find((order) =>
    ["PICKED_UP", "OUT_FOR_DELIVERY"].includes(order.status)
  );

  useEffect(() => {
    if (!activeDelivery) {
      setLocMode("off");
      simRef.current = null;
      return;
    }

    const tick = async () => {
      const list = assignedRef.current;
      const target = list.find(
        (order) =>
          order.id === activeDelivery.id &&
          ["PICKED_UP", "OUT_FOR_DELIVERY"].includes(order.status)
      );
      if (!target) return;

      const origin =
        target.restaurant?.lat != null && target.restaurant.lng != null
          ? { lat: target.restaurant.lat, lng: target.restaurant.lng }
          : null;
      const destination =
        target.address?.lat != null && target.address.lng != null
          ? { lat: target.address.lat, lng: target.address.lng }
          : null;

      let point: { lat: number; lng: number } | null = null;

      // 1) Prefer real GPS position.
      if (typeof navigator !== "undefined" && "geolocation" in navigator) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 4000,
              maximumAge: 2000
            });
          });
          point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocMode("live");
        } catch {
          /* no GPS fix - fall back to simulated movement */
        }
      }

      // 2) Simulate movement along the route.
      if (!point && origin) {
        if (target.status === "PICKED_UP" || !destination) {
          point = origin;
        } else {
          const key = `${target.id}:${target.status}`;
          if (!simRef.current || simRef.current.key !== key) {
            simRef.current = { key, start: Date.now() };
          }
          const t = Math.min(1, (Date.now() - simRef.current.start) / 120000);
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          point = {
            lat: origin.lat + (destination.lat - origin.lat) * eased,
            lng: origin.lng + (destination.lng - origin.lng) * eased
          };
        }
        setLocMode("sim");
      }

      if (point) {
        try {
          await api.riderUpdateLocation(point.lat, point.lng);
        } catch {
          /* transient - next tick will retry */
        }
      }
    };

    tick();
    const timer = setInterval(tick, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDelivery?.id, activeDelivery?.status]);

  const toggleAvailability = async () => {
    if (!rider) return;
    setBusy("availability");
    try {
      const res = await api.riderSetAvailability(!rider.isAvailable);
      setRider(res.rider);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  const accept = async (id: string) => {
    setBusy(id);
    try {
      await api.riderAccept(id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  const advance = async (id: string, status: string) => {
    setBusy(id);
    try {
      await api.riderUpdateStatus(id, status);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  /** Captures GPS at tap time, asks the server for an authorized route, opens Maps. */
  const navigate = async (id: string) => {
    setBusy(id);
    setError("");
    try {
      const coords = await getCurrentPosition({ timeout: 8000 });
      // No GPS fix (permission denied or location services off) -> do not open Maps.
      if (!coords) {
        setError("Turn on location/GPS to start navigation.");
        return;
      }
      const { navigation } = await api.riderNavigation(id, coords);
      openGoogleMaps(navigation);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  const activeAssigned = assigned.filter(
    (order) => !["DELIVERED", "CANCELLED"].includes(order.status)
  );

  return (
    <div className="dash dash--rider">
      <div className="dash__head">
        <div>
          <h1 className="page-title">Your deliveries</h1>
          <p className="muted">Orders allocated to you by the admin team.</p>
        </div>
        <div className="toolbar">
          {rider && (
            <span
              data-testid="loc-mode"
              className={`badge ${locMode === "off" ? "badge--closed" : "badge--live"}`}
              title={
                locMode === "live"
                  ? "Sharing your real GPS position"
                  : locMode === "sim"
                    ? "Simulating movement along the route (no GPS fix)"
                    : "No active delivery to share"
              }
            >
              {locMode === "live" ? "📡 Live GPS" : locMode === "sim" ? "📡 Simulated location" : "📍 Not sharing"}
            </span>
          )}
          {rider && (
            <button
              type="button"
              className={`toggle${rider.isAvailable ? " is-on" : ""}`}
              disabled={busy === "availability"}
              onClick={toggleAvailability}
              aria-pressed={rider.isAvailable}
            >
              <span className="toggle__knob" />
              <span className="toggle__label">
                {rider.isAvailable ? "Available" : "Offline"}
              </span>
            </button>
          )}
          <button className="btn btn--ghost btn--sm" type="button" onClick={load}>
            ↻
          </button>
        </div>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      <div className="stat-grid stat-grid--rider">
        <div className="stat stat--green">
          <span className="stat__icon">📦</span>
          <span className="stat__value">{stats?.assigned ?? 0}</span>
          <span className="stat__label">Active deliveries</span>
        </div>
        <div className="stat stat--blue">
          <span className="stat__icon">🆕</span>
          <span className="stat__value">{available.length}</span>
          <span className="stat__label">Available to claim</span>
        </div>
        <div className="stat stat--brand">
          <span className="stat__icon">✅</span>
          <span className="stat__value">{stats?.delivered ?? 0}</span>
          <span className="stat__label">Completed</span>
        </div>
      </div>

      <section className="dash__section">
        <h2>Assigned to you</h2>
        {loading ? (
          <p className="page-loading">Loading…</p>
        ) : activeAssigned.length === 0 ? (
          <p className="empty">No active deliveries. You are all caught up 🎉</p>
        ) : (
          <div className="delivery-list">
            {activeAssigned.map((order) => {
              const action = nextAction(order.status);
              return (
                <article className="card delivery" key={order.id}>
                  <div className="delivery__top">
                    <div>
                      <h3>{order.restaurant?.name ?? "Restaurant"}</h3>
                      <p className="muted">#{order.id.slice(-6)} · {formatDate(order.placedAt)}</p>
                    </div>
                    <span className={statusClass(order.status)}>
                      {orderStatusLabel(order.status)}
                    </span>
                  </div>

                  <p className="delivery__address">
                    <strong>Drop-off:</strong> {formatAddress(order.address)}
                  </p>
                  <p className="muted">
                    {order.items.map((item) => `${item.quantity}× ${item.nameSnapshot}`).join(", ")}
                  </p>

                  <div className="delivery__foot">
                    <span className="price">{money(order.total)}</span>
                    <span className="muted">{order.paymentMethod}</span>
                    {NAVIGATABLE_STATUSES.includes(order.status) && (
                      <button
                        className="btn btn--primary btn--sm"
                        type="button"
                        data-testid={`navigate-${order.id}`}
                        disabled={busy === order.id}
                        onClick={() => navigate(order.id)}
                      >
                        {busy === order.id ? "…" : "🧭 Navigate"}
                      </button>
                    )}
                    {action && (
                      <button
                        className="btn btn--ghost btn--sm"
                        type="button"
                        disabled={busy === order.id}
                        onClick={() => advance(order.id, action.to)}
                      >
                        {busy === order.id ? "…" : action.label}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="dash__section">
        <h2>Available to claim</h2>
        <p className="muted">Unassigned orders you can pick up right now.</p>
        {available.length === 0 ? (
          <p className="empty">No unassigned orders waiting.</p>
        ) : (
          <div className="delivery-list">
            {available.map((order) => (
              <article className="card delivery" key={order.id}>
                <div className="delivery__top">
                  <div>
                    <h3>{order.restaurant?.name ?? "Restaurant"}</h3>
                    <p className="muted">#{order.id.slice(-6)} · {formatDate(order.placedAt)}</p>
                  </div>
                  <span className={statusClass(order.status)}>
                    {orderStatusLabel(order.status)}
                  </span>
                </div>
                <p className="delivery__address">
                  <strong>Drop-off:</strong> {formatAddress(order.address)}
                </p>
                <div className="delivery__foot">
                  <span className="price">{money(order.total)}</span>
                  <button
                    className="btn btn--primary btn--sm"
                    type="button"
                    disabled={busy === order.id}
                    onClick={() => accept(order.id)}
                  >
                    {busy === order.id ? "…" : "Accept delivery"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
