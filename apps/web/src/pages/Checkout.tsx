import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { LiveMap } from "../components/LiveMap";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { money } from "../format";
import { getCurrentPosition, reverseGeocode, type GeoCoords } from "../geo";

const TAX_RATE = 0.08;

export function Checkout() {
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const navigate = useNavigate();

  const saved = user?.addresses ?? [];
  const defaultAddress = saved[0];

  const [addressMode, setAddressMode] = useState<string>(defaultAddress?.id ?? "new");
  const [line1, setLine1] = useState(defaultAddress?.line1 ?? "");
  const [city, setCity] = useState(defaultAddress?.city ?? "");
  const [postalCode, setPostalCode] = useState(defaultAddress?.postalCode ?? "");
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash on delivery");
  const [couponCode, setCouponCode] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const subtotal = cart?.subtotal ?? 0;
  const deliveryFee = cart?.restaurant?.deliveryFee ?? 0;

  const { tax, total } = useMemo(() => {
    const computedTax = Math.round(subtotal * TAX_RATE * 100) / 100;
    return { tax: computedTax, total: subtotal + deliveryFee + computedTax };
  }, [subtotal, deliveryFee]);

  const useLiveLocation = async () => {
    setLocError("");
    setError("");
    setLocating(true);
    try {
      const point = await getCurrentPosition();
      // No GPS fix -> tell the customer instead of silently using a stale point.
      if (!point) {
        setLocError("We couldn't get your location. Turn on GPS and allow location access.");
        return;
      }
      setCoords(point);
      setAddressMode("new");

      // Best-effort human-readable address; coordinates are always kept regardless.
      const geo = await reverseGeocode(point);
      const fallbackLine1 = `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
      setLine1((prev) => geo?.line1 ?? (prev.trim() || fallbackLine1));
      setCity((prev) => geo?.city ?? (prev.trim() || "Live location"));
      if (geo?.postalCode) setPostalCode(geo.postalCode);
    } finally {
      setLocating(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (addressMode === "new" && (!line1.trim() || !city.trim())) {
      setError("Please enter a delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      const { order } = await api.createOrder({
        addressId: addressMode === "new" ? undefined : addressMode,
        address:
          addressMode === "new"
            ? {
                line1,
                city,
                postalCode: postalCode || undefined,
                label: coords ? "Live location" : "Delivery",
                lat: coords?.lat,
                lng: coords?.lng
              }
            : undefined,
        paymentMethod,
        notes: notes || undefined,
        couponCode: couponCode.trim() || undefined
      });
      await refresh();
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <section className="checkout-empty">
        <h2>Your cart is empty</h2>
        <p className="muted">Add a few dishes before checking out.</p>
        <Link className="btn btn--primary" to="/">
          Browse restaurants
        </Link>
      </section>
    );
  }

  return (
    <section>
      <Link className="back-link" to="/">
        ← Continue shopping
      </Link>
      <h1 className="page-title">Checkout</h1>

      <div className="checkout">
        <form className="checkout__form card" onSubmit={submit}>
          <fieldset className="fieldset">
            <legend>Delivery address</legend>

            {saved.length > 0 && (
              <div className="address-options">
                {saved.map((address) => (
                  <label className="radio" key={address.id}>
                    <input
                      type="radio"
                      name="address"
                      checked={addressMode === address.id}
                      onChange={() => {
                        setAddressMode(address.id);
                        setCoords(null);
                      }}
                    />
                    <span>
                      {address.label ? `${address.label} · ` : ""}
                      {address.line1}, {address.city}
                    </span>
                  </label>
                ))}
                <label className="radio">
                  <input
                    type="radio"
                    name="address"
                    checked={addressMode === "new"}
                    onChange={() => setAddressMode("new")}
                  />
                  <span>Use a new address</span>
                </label>
              </div>
            )}

            <div className="live-location">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={useLiveLocation}
                disabled={locating}
              >
                {locating ? "Locating…" : "📡 Use my live location"}
              </button>
              {coords && (
                <span className="live-location__pinned">
                  <span className="badge badge--live">Pinned</span>
                  <code>
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </code>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setCoords(null)}
                  >
                    Clear
                  </button>
                </span>
              )}
            </div>
            {locError && <p className="alert alert--error">{locError}</p>}
            {coords && (
              <div className="live-location__map">
                <LiveMap origin={null} destination={coords} rider={null} height={180} />
              </div>
            )}

            {addressMode === "new" && (
              <div className="field-grid">
                <label className="input input--full">
                  <span>Street address</span>
                  <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="B-203, Shivalik Enclave, Ellisbridge" />
                </label>
                <label className="input">
                  <span>City</span>
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ahmedabad" />
                </label>
                <label className="input">
                  <span>Postal code</span>
                  <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="380006" />
                </label>
              </div>
            )}
          </fieldset>

          <fieldset className="fieldset">
            <legend>Payment method</legend>
            <div className="radio-group">
              {["Cash on delivery", "Credit / Debit card", "Online wallet"].map((method) => (
                <label className="radio" key={method}>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === method}
                    onChange={() => setPaymentMethod(method)}
                  />
                  <span>{method}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="fieldset">
            <legend>Extras</legend>
            <div className="field-grid">
              <label className="input">
                <span>Coupon code</span>
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="WELCOME10"
                />
              </label>
              <label className="input">
                <span>Delivery notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ring the bell" />
              </label>
            </div>
          </fieldset>

          {error && <p className="alert alert--error">{error}</p>}

          <button className="btn btn--primary btn--block" type="submit" disabled={submitting}>
            {submitting ? "Placing order…" : `Place order · ${money(total)}`}
          </button>
        </form>

        <aside className="card summary">
          <h2>Order summary</h2>
          <p className="muted">{cart.restaurant?.name}</p>

          {cart.items.map((item) => (
            <div className="summary__row" key={item.id}>
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{money(item.lineTotal)}</span>
            </div>
          ))}

          <hr className="summary__rule" />

          <div className="summary__row">
            <span>Subtotal</span>
            <span>{money(subtotal)}</span>
          </div>
          <div className="summary__row">
            <span>Delivery</span>
            <span>{money(deliveryFee)}</span>
          </div>
          <div className="summary__row">
            <span>Tax (8%)</span>
            <span>{money(tax)}</span>
          </div>
          <div className="summary__row summary__row--grand">
            <span>Total</span>
            <span>{money(total)}</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
