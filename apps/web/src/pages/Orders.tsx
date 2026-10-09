import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Order } from "../types";
import { formatDate, money, orderStatusLabel } from "../format";

export function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .orders()
      .then((res) => setOrders(res.orders))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-loading">Loading your orders…</div>;
  if (error) return <p className="alert alert--error">{error}</p>;

  return (
    <section>
      <h1 className="page-title">My orders</h1>

      {orders.length === 0 && (
        <div className="empty">
          <p>You haven&apos;t placed any orders yet.</p>
          <Link className="btn btn--primary" to="/">
            Browse restaurants
          </Link>
        </div>
      )}

      <div className="orders">
        {orders.map((order) => (
          <Link className="order-card card" key={order.id} to={`/orders/${order.id}`}>
            <div className="order-card__top">
              <strong>#{order.id.slice(-6).toUpperCase()}</strong>
              <span className={`badge badge--${order.status.toLowerCase()}`}>
                {orderStatusLabel(order.status)}
              </span>
            </div>
            <p className="muted">
              {order.restaurant?.name} · {formatDate(order.placedAt)}
            </p>
            <p className="muted">
              {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
            </p>
            <div className="order-card__foot">
              <span className="price">{money(order.total)}</span>
              <span className="link">View &amp; track →</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
