import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { money } from "../../format";
import type { AdminRestaurant, MenuItem } from "../../types";

const EMPTY_RESTAURANT = {
  name: "",
  description: "",
  address: "",
  deliveryFee: "2.99",
  etaMinutes: "30"
};

const EMPTY_ITEM = { name: "", description: "", price: "", emoji: "🍽️" };

export function AdminRestaurants() {
  const [restaurants, setRestaurants] = useState<AdminRestaurant[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_RESTAURANT);
  const [saving, setSaving] = useState(false);

  const [menuFor, setMenuFor] = useState<AdminRestaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);

  const load = useCallback(async () => {
    try {
      const res = await api.adminRestaurants();
      setRestaurants(res.restaurants);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openMenu = async (restaurant: AdminRestaurant) => {
    setMenuFor(restaurant);
    setItemForm(EMPTY_ITEM);
    try {
      const res = await api.adminMenuItems(restaurant.id);
      setMenuItems(res.menuItems);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const refreshMenu = async (restaurantId: string) => {
    const res = await api.adminMenuItems(restaurantId);
    setMenuItems(res.menuItems);
  };

  const toggleOpen = async (restaurant: AdminRestaurant) => {
    setBusyId(restaurant.id);
    try {
      await api.adminUpdateRestaurant(restaurant.id, { isOpen: !restaurant.isOpen });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const createRestaurant = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.adminCreateRestaurant({
        name: form.name,
        description: form.description || undefined,
        address: form.address || undefined,
        deliveryFee: Number(form.deliveryFee) || 0,
        etaMinutes: Number(form.etaMinutes) || 30
      });
      setForm(EMPTY_RESTAURANT);
      setShowForm(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const createItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!menuFor) return;
    try {
      await api.adminCreateMenuItem({
        restaurantId: menuFor.id,
        name: itemForm.name,
        description: itemForm.description || undefined,
        price: Number(itemForm.price) || 0,
        emoji: itemForm.emoji || undefined
      });
      setItemForm(EMPTY_ITEM);
      await refreshMenu(menuFor.id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggleItem = async (item: MenuItem) => {
    try {
      await api.adminUpdateMenuItem(item.id, { isAvailable: !item.isAvailable });
      if (menuFor) await refreshMenu(menuFor.id);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const deleteItem = async (item: MenuItem) => {
    try {
      await api.adminDeleteMenuItem(item.id);
      if (menuFor) await refreshMenu(menuFor.id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1 className="page-title">Restaurants</h1>
          <p className="muted">Add restaurants, manage availability and edit their menus.</p>
        </div>
        <button
          className="btn btn--primary btn--sm"
          type="button"
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? "Cancel" : "+ Add restaurant"}
        </button>
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      {showForm && (
        <form className="card inline-form" onSubmit={createRestaurant}>
          <div className="field-grid">
            <label className="input input--full">
              <span>Name</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Pizza Palace"
                required
              />
            </label>
            <label className="input input--full">
              <span>Description</span>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Wood-fired pizzas & sides"
              />
            </label>
            <label className="input input--full">
              <span>Address</span>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="12 High Street"
              />
            </label>
            <label className="input">
              <span>Delivery fee (₹)</span>
              <input
                type="number"
                step="0.01"
                value={form.deliveryFee}
                onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
              />
            </label>
            <label className="input">
              <span>ETA (minutes)</span>
              <input
                type="number"
                value={form.etaMinutes}
                onChange={(e) => setForm({ ...form, etaMinutes: e.target.value })}
              />
            </label>
          </div>
          <button className="btn btn--primary btn--sm" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Create restaurant"}
          </button>
        </form>
      )}

      <div className="rest-grid">
        {restaurants.map((restaurant) => (
          <div className="card rest-card" key={restaurant.id}>
            <div className="rest-card__top">
              <div>
                <h3>{restaurant.name}</h3>
                <p className="muted rest-card__desc">{restaurant.description ?? "No description"}</p>
              </div>
              <span className={`badge ${restaurant.isOpen ? "badge--delivered" : "badge--closed"}`}>
                {restaurant.isOpen ? "Open" : "Closed"}
              </span>
            </div>

            <div className="rest-card__meta">
              <span>⭐ {restaurant.rating?.toFixed?.(1) ?? restaurant.rating}</span>
              <span>🛵 {money(restaurant.deliveryFee)}</span>
              <span>⏱ {restaurant.etaMinutes} min</span>
              <span>🍽 {restaurant._count?.menuItems ?? 0} items</span>
              <span>🧾 {restaurant._count?.orders ?? 0} orders</span>
            </div>
            <p className="muted rest-card__owner">Owner: {restaurant.owner?.name ?? "—"}</p>
            {restaurant.address && (
              <p className="muted rest-card__addr">📍 {restaurant.address}</p>
            )}

            <div className="rest-card__actions">
              <button
                className="btn btn--ghost btn--sm"
                type="button"
                disabled={busyId === restaurant.id}
                onClick={() => toggleOpen(restaurant)}
              >
                {restaurant.isOpen ? "Close store" : "Open store"}
              </button>
              <button
                className="btn btn--primary btn--sm"
                type="button"
                onClick={() => openMenu(restaurant)}
              >
                Manage menu
              </button>
            </div>

            {menuFor?.id === restaurant.id && (
              <div className="menu-manage">
                <div className="menu-manage__head">
                  <strong>Menu · {restaurant.name}</strong>
                  <button className="icon-btn" type="button" onClick={() => setMenuFor(null)}>
                    ✕
                  </button>
                </div>

                {menuItems.length === 0 ? (
                  <p className="muted">No menu items yet.</p>
                ) : (
                  <ul className="menu-manage__list">
                    {menuItems.map((item) => (
                      <li key={item.id} className={item.isAvailable ? "" : "is-off"}>
                        <span className="menu-manage__emoji">{item.emoji ?? "🍽️"}</span>
                        <span className="menu-manage__name">
                          {item.name}
                          <small className="muted">{money(item.price)}</small>
                        </span>
                        <button
                          className="link-btn"
                          type="button"
                          onClick={() => toggleItem(item)}
                        >
                          {item.isAvailable ? "Mark out" : "Mark available"}
                        </button>
                        <button
                          className="link-danger"
                          type="button"
                          onClick={() => deleteItem(item)}
                        >
                          Delete
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form className="menu-manage__add" onSubmit={createItem}>
                  <input
                    className="select select--sm"
                    value={itemForm.name}
                    onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    placeholder="New item name"
                    required
                  />
                  <input
                    className="select select--sm"
                    type="number"
                    step="0.01"
                    value={itemForm.price}
                    onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                    placeholder="Price"
                    required
                  />
                  <input
                    className="select select--sm"
                    value={itemForm.emoji}
                    onChange={(e) => setItemForm({ ...itemForm, emoji: e.target.value })}
                    placeholder="🍔"
                  />
                  <button className="btn btn--primary btn--sm" type="submit">
                    Add item
                  </button>
                </form>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
