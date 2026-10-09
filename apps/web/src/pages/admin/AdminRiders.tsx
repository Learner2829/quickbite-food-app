import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import type { AdminRider } from "../../types";

export function AdminRiders() {
  const [riders, setRiders] = useState<AdminRider[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", vehicle: "Scooter" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.adminRiders();
      setRiders(res.riders);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (rider: AdminRider) => {
    setBusyId(rider.id);
    try {
      await api.adminSetRiderAvailability(rider.id, !rider.isAvailable);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.adminCreateRider(form);
      setForm({ name: "", email: "", phone: "", vehicle: "Scooter" });
      setShowForm(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1 className="page-title">Riders</h1>
          <p className="muted">Onboard riders and control who is available for allocation.</p>
        </div>
        <button
          className="btn btn--primary btn--sm"
          type="button"
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? "Cancel" : "+ Add rider"}
        </button>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      {showForm && (
        <form className="card inline-form" onSubmit={create}>
          <div className="field-grid">
            <label className="input">
              <span>Name</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Alex Rider"
                required
              />
            </label>
            <label className="input">
              <span>Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="alex@quickbite.dev"
                required
              />
            </label>
            <label className="input">
              <span>Phone</span>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </label>
            <label className="input">
              <span>Vehicle</span>
              <select
                value={form.vehicle}
                onChange={(e) => setForm({ ...form, vehicle: e.target.value })}
              >
                <option>Scooter</option>
                <option>Bicycle</option>
                <option>Car</option>
                <option>Motorcycle</option>
              </select>
            </label>
          </div>
          <p className="muted">Default password: <code>password123</code></p>
          <button className="btn btn--primary btn--sm" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Create rider"}
          </button>
        </form>
      )}

      {riders.length === 0 ? (
        <p className="empty">No riders yet. Add one to start allocating deliveries.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Rider</th>
                <th>Contact</th>
                <th>Vehicle</th>
                <th className="data__num">Active</th>
                <th className="data__num">Delivered</th>
                <th>Available</th>
              </tr>
            </thead>
            <tbody>
              {riders.map((rider) => (
                <tr key={rider.id}>
                  <td>
                    <strong>{rider.name}</strong>
                  </td>
                  <td>
                    {rider.email}
                    <div className="muted data__sub">{rider.phone ?? "—"}</div>
                  </td>
                  <td>{rider.vehicle}</td>
                  <td className="data__num">{rider.assignedCount}</td>
                  <td className="data__num">{rider.totalDeliveries}</td>
                  <td>
                    <button
                      type="button"
                      className={`toggle${rider.isAvailable ? " is-on" : ""}`}
                      disabled={busyId === rider.id}
                      onClick={() => toggle(rider)}
                      aria-pressed={rider.isAvailable}
                    >
                      <span className="toggle__knob" />
                      <span className="toggle__label">
                        {rider.isAvailable ? "Available" : "Offline"}
                      </span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
