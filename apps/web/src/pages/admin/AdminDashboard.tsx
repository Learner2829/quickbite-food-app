import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import { Dropdown } from "../../components/Dropdown";
import { formatDate, money, orderStatusLabel, statusClass } from "../../format";
import type { AdminOrder, AdminRider, AdminStats } from "../../types";

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [riders, setRiders] = useState<AdminRider[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const [statsRes, ordersRes, ridersRes] = await Promise.all([
        api.adminStats(),
        api.adminOrders(),
        api.adminRiders()
      ]);
      setStats(statsRes.stats);
      setOrders(ordersRes.orders);
      setRiders(ridersRes.riders);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assign = async (orderId: string, riderId: string) => {
    setBusyId(orderId);
    try {
      await api.adminAssignRider(orderId, riderId || null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const recent = orders.slice(0, 6);

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="muted">Everything happening across the platform right now.</p>
        </div>
        <button className="btn btn--ghost btn--sm" type="button" onClick={load}>
          ↻ Refresh
        </button>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      <div className="stat-grid">
        <div className="stat stat--brand">
          <span className="stat__icon">🧾</span>
          <span className="stat__value">{stats?.totalOrders ?? "—"}</span>
          <span className="stat__label">Total orders</span>
        </div>
        <div className="stat stat--amber">
          <span className="stat__icon">⏳</span>
          <span className="stat__value">{stats?.pendingOrders ?? "—"}</span>
          <span className="stat__label">Awaiting allocation</span>
        </div>
        <div className="stat stat--blue">
          <span className="stat__icon">🚦</span>
          <span className="stat__value">{stats?.activeOrders ?? "—"}</span>
          <span className="stat__label">Active deliveries</span>
        </div>
        <div className="stat stat--green">
          <span className="stat__icon">🛵</span>
          <span className="stat__value">
            {stats ? `${stats.activeRiders}/${stats.totalRiders}` : "—"}
          </span>
          <span className="stat__label">Riders available</span>
        </div>
        <div className="stat">
          <span className="stat__icon">🏪</span>
          <span className="stat__value">{stats?.totalRestaurants ?? "—"}</span>
          <span className="stat__label">Restaurants</span>
        </div>
        <div className="stat">
          <span className="stat__icon">👥</span>
          <span className="stat__value">{stats?.totalUsers ?? "—"}</span>
          <span className="stat__label">Users</span>
        </div>
        <div className="stat stat--green">
          <span className="stat__icon">💰</span>
          <span className="stat__value">{stats ? money(stats.revenue) : "—"}</span>
          <span className="stat__label">Delivered revenue</span>
        </div>
      </div>

      <section className="dash__section">
        <div className="dash__section-head">
          <h2>Recent orders</h2>
          <Link className="link" to="/admin/orders">
            View all →
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="empty">No orders yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Restaurant</th>
                  <th>Status</th>
                  <th>Allocate rider</th>
                  <th className="data__num">Total</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <code>#{order.id.slice(-6)}</code>
                      <div className="muted data__sub">{formatDate(order.placedAt)}</div>
                    </td>
                    <td>{order.customer?.name ?? "—"}</td>
                    <td>{order.restaurant?.name ?? "—"}</td>
                    <td>
                      <span className={statusClass(order.status)}>
                        {orderStatusLabel(order.status)}
                      </span>
                    </td>
                    <td>
                      <Dropdown
                        className={
                          order.rider ? "btn btn--ghost btn--sm" : "btn btn--primary btn--sm"
                        }
                        label={
                          order.rider ? (
                            <>
                              <span>{order.rider.user.name}</span>
                              <span className="dropdown__caret">▾</span>
                            </>
                          ) : (
                            <>＋ Assign rider</>
                          )
                        }
                      >
                        {(close) => (
                          <>
                            <div className="dropdown__head">Allocate rider</div>
                            {riders.map((rider) => (
                              <button
                                key={rider.id}
                                type="button"
                                className={`dropdown__item${
                                  order.rider?.id === rider.id ? " is-selected" : ""
                                }`}
                                onClick={async () => {
                                  await assign(order.id, rider.id);
                                  close();
                                }}
                              >
                                <span>{rider.name}</span>
                                <span className="dropdown__hint">
                                  {rider.isAvailable ? "Available" : "Offline"}
                                </span>
                              </button>
                            ))}
                            {order.rider && (
                              <>
                                <hr className="dropdown__sep" />
                                <button
                                  type="button"
                                  className="dropdown__item"
                                  onClick={async () => {
                                    await assign(order.id, "");
                                    close();
                                  }}
                                >
                                  Unassign rider
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </Dropdown>
                    </td>
                    <td className="data__num">{money(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
