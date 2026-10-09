import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { Dropdown } from "../../components/Dropdown";
import { ORDER_STATUSES, formatDate, money, orderStatusLabel, statusClass } from "../../format";
import type { AdminOrder, AdminRider } from "../../types";

export function AdminOrders() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [riders, setRiders] = useState<AdminRider[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const [ordersRes, ridersRes] = await Promise.all([
        api.adminOrders(status ? { status } : {}),
        api.adminRiders()
      ]);
      setOrders(ordersRes.orders);
      setRiders(ridersRes.riders);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, [status]);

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

  const changeStatus = async (orderId: string, next: string) => {
    setBusyId(orderId);
    try {
      await api.adminUpdateOrderStatus(orderId, next, "Updated by admin");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="muted">Allocate riders and move orders through fulfilment.</p>
        </div>
        <div className="toolbar">
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {orderStatusLabel(s)}
              </option>
            ))}
          </select>
          <button className="btn btn--ghost btn--sm" type="button" onClick={load}>
            ↻
          </button>
        </div>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      {orders.length === 0 ? (
        <p className="empty">No orders match this filter.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Restaurant</th>
                <th>Rider</th>
                <th>Status</th>
                <th className="data__num">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <code>#{order.id.slice(-6)}</code>
                    <div className="muted data__sub">
                      {formatDate(order.placedAt)} · {order.paymentMethod}
                    </div>
                  </td>
                  <td>
                    {order.customer?.name ?? "—"}
                    <div className="muted data__sub">{order.customer?.phone ?? ""}</div>
                  </td>
                  <td>{order.restaurant?.name ?? "—"}</td>
                  <td>
                    <Dropdown
                      className={
                        order.rider
                          ? "btn btn--ghost btn--sm"
                          : "btn btn--primary btn--sm"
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
                  <td>
                    <Dropdown
                      className="btn btn--ghost btn--sm"
                      label={
                        <>
                          <span className={statusClass(order.status)}>
                            {orderStatusLabel(order.status)}
                          </span>
                          <span className="dropdown__caret">▾</span>
                        </>
                      }
                    >
                      {(close) => (
                        <>
                          <div className="dropdown__head">Update status</div>
                          {ORDER_STATUSES.map((statusOption) => (
                            <button
                              key={statusOption}
                              type="button"
                              className={`dropdown__item${
                                order.status === statusOption ? " is-selected" : ""
                              }`}
                              onClick={async () => {
                                await changeStatus(order.id, statusOption);
                                close();
                              }}
                            >
                              {orderStatusLabel(statusOption)}
                            </button>
                          ))}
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
    </div>
  );
}
