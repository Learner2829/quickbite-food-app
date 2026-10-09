import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { LiveMap } from "../components/LiveMap";
import type { LiveTrack, Order, StatusEvent } from "../types";
import { formatDate, money, orderStatusLabel } from "../format";

const FLOW = [
  "PENDING",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "DELIVERED"
];

export function OrderTracking() {
  const { id = "" } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [track, setTrack] = useState<LiveTrack | null>(null);
  const [history, setHistory] = useState<StatusEvent[]>([]);
  const [eta, setEta] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const statusRef = useRef("");

  const load = () => {
    Promise.all([api.order(id), api.track(id)])
      .then(([orderRes, trackRes]) => {
        setOrder(orderRes.order);
        setTrack(trackRes);
        setHistory(trackRes.history);
        setEta(trackRes.etaMinutes);
        statusRef.current = trackRes.status;
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(async () => {
      try {
        const t = await api.track(id);
        setTrack(t);
        setHistory(t.history);
        setEta(t.etaMinutes);
        // Full reload when the status changes (keeps badge, cancel button fresh).
        if (t.status !== statusRef.current) {
          statusRef.current = t.status;
          load();
        }
        if (t.status === "DELIVERED" || t.status === "CANCELLED") {
          window.clearInterval(timer);
        }
      } catch {
        /* transient network error - keep polling */
      }
    }, 3000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const cancel = async () => {
    setCancelling(true);
    try {
      await api.cancelOrder(id);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <div className="page-loading">Loading order…</div>;
  if (error) return <p className="alert alert--error">{error}</p>;
  if (!order) return null;

  const currentIndex = FLOW.indexOf(order.status);
  const canCancel = ["PENDING", "ACCEPTED"].includes(order.status);
  const riderHasPosition =
    track?.rider && track.rider.lat != null && track.rider.lng != null;
  const onItsWay = ["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status);

  return (
    <section>
      <Link className="back-link" to="/orders">
        ← My orders
      </Link>

      <div className="track-head">
        <div>
          <h1 className="page-title">Order #{order.id.slice(-6).toUpperCase()}</h1>
          <p className="muted">{order.restaurant?.name}</p>
        </div>
        <span className={`badge badge--${order.status.toLowerCase()}`}>
          {orderStatusLabel(order.status)}
        </span>
      </div>

      {order.status !== "CANCELLED" && (
        <>
          <div className="eta">
            <span className="eta__icon">🛵</span>
            <div>
              <strong>Estimated delivery</strong>
              <p className="muted">{eta ?? 30} minutes</p>
            </div>
          </div>

          <ol className="timeline">
            {FLOW.map((step, index) => {
              const done = currentIndex >= index;
              const current = currentIndex === index;
              return (
                <li key={step} className={`timeline__step${done ? " is-done" : ""}${current ? " is-current" : ""}`}>
                  <span className="timeline__dot">{done ? "✓" : index + 1}</span>
                  <span className="timeline__label">{orderStatusLabel(step)}</span>
                </li>
              );
            })}
          </ol>

          {(track?.origin || track?.destination) && (
            <div className="card track-map-card">
              <div className="track-map__head">
                <h2 className="track-map__title">Live tracking</h2>
                <span className={`badge ${riderHasPosition ? "badge--live" : "badge--closed"}`}>
                  {riderHasPosition ? "🛵 Rider live" : "Waiting for rider…"}
                </span>
              </div>
              <LiveMap
                origin={track?.origin ?? null}
                destination={track?.destination ?? null}
                rider={riderHasPosition ? { lat: track!.rider!.lat!, lng: track!.rider!.lng! } : null}
              />
              <p className="muted track-map__hint">
                {riderHasPosition
                  ? onItsWay
                    ? "Your rider is headed your way. Position refreshes every few seconds."
                    : "Your rider is on the move. Position refreshes every few seconds."
                  : onItsWay
                    ? "Live position will appear here once your rider starts sharing it."
                    : "The rider will appear here once your order is out for delivery."}
              </p>
              <div className="track-legend">
                <span>🏪 Restaurant</span>
                <span>🏠 Delivery address</span>
                <span>🛵 Rider</span>
              </div>
            </div>
          )}
        </>
      )}

      <div className="track-grid">
        <div className="card">
          <h2>Items</h2>
          {order.items.map((item) => (
            <div className="summary__row" key={item.id}>
              <span>
                {item.quantity} × {item.nameSnapshot}
              </span>
              <span>{money(item.unitPrice * item.quantity)}</span>
            </div>
          ))}
          <hr className="summary__rule" />
          <div className="summary__row">
            <span>Subtotal</span>
            <span>{money(order.subtotal)}</span>
          </div>
          <div className="summary__row">
            <span>Delivery</span>
            <span>{money(order.deliveryFee)}</span>
          </div>
          {order.discount > 0 && (
            <div className="summary__row">
              <span>Discount</span>
              <span>−{money(order.discount)}</span>
            </div>
          )}
          <div className="summary__row">
            <span>Tax</span>
            <span>{money(order.tax)}</span>
          </div>
          <div className="summary__row summary__row--grand">
            <span>Total</span>
            <span>{money(order.total)}</span>
          </div>
          <p className="muted">
            {order.paymentMethod} · {order.paymentStatus}
          </p>
        </div>

        <div className="card">
          <h2>Activity</h2>
          <ul className="activity">
            {history.map((event) => (
              <li key={event.id}>
                <strong>{orderStatusLabel(event.status)}</strong>
                <span className="muted"> · {formatDate(event.createdAt)}</span>
                {event.note && <p className="muted">{event.note}</p>}
              </li>
            ))}
          </ul>

          {canCancel && (
            <button className="btn btn--danger" type="button" onClick={cancel} disabled={cancelling}>
              {cancelling ? "Cancelling…" : "Cancel order"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}