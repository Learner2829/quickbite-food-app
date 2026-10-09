import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { formatDate } from "../../format";
import type { AdminUser } from "../../types";

const ROLES = ["", "CUSTOMER", "RIDER", "OWNER", "ADMIN"];

export function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.adminUsers({ role: role || undefined, q: q || undefined });
      setUsers(res.users);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, [role, q]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (target: AdminUser) => {
    setBusyId(target.id);
    try {
      await api.adminSetUserActive(target.id, !target.isActive);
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
          <h1 className="page-title">Users</h1>
          <p className="muted">Every account on the platform. Deactivated users can't sign in.</p>
        </div>
        <div className="toolbar">
          <input
            className="select"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email"
          />
          <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r || "all"} value={r}>
                {r ? r.charAt(0) + r.slice(1).toLowerCase() : "All roles"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      {users.length === 0 ? (
        <p className="empty">No users match this filter.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const isSelf = user.id === me?.id;
                return (
                  <tr key={user.id} className={user.isActive ? "" : "is-inactive"}>
                    <td>
                      <strong>{user.name}</strong>
                      {isSelf && <span className="muted data__sub"> (you)</span>}
                    </td>
                    <td>{user.email}</td>
                    <td>{user.phone ?? "—"}</td>
                    <td>
                      <span className="badge badge--closed">{user.role}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`toggle${user.isActive ? " is-on" : ""}`}
                        disabled={busyId === user.id || isSelf}
                        onClick={() => toggleActive(user)}
                        aria-pressed={user.isActive}
                        title={isSelf ? "You can't deactivate your own account" : undefined}
                      >
                        <span className="toggle__knob" />
                        <span className="toggle__label">
                          {user.isActive ? "Active" : "Deactivated"}
                        </span>
                      </button>
                    </td>
                    <td className="muted">{formatDate(user.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}