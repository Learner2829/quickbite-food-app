import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import type { MenuItem, RestaurantDetail } from "../types";
import { money } from "../format";
import { ItemCard } from "../components/ItemCard";
import { ItemModal } from "../components/ItemModal";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export function RestaurantPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { add } = useCart();

  const [restaurant, setRestaurant] = useState<RestaurantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .restaurant(id)
      .then((res) => setRestaurant(res.restaurant))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const items = useMemo(() => {
    if (!restaurant) return [];
    if (!activeCategory) return restaurant.menuItems;
    return restaurant.menuItems.filter((item) => item.categoryId === activeCategory);
  }, [restaurant, activeCategory]);

  const handleAdd = async (item: MenuItem, quantity = 1) => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      await add(item.id, quantity);
      setModalItem(null);
      setToast(`Added ${item.name} to cart`);
      setTimeout(() => setToast(""), 2000);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) return <div className="page-loading">Loading menu…</div>;
  if (error && !restaurant) return <p className="alert alert--error">{error}</p>;
  if (!restaurant) return null;

  return (
    <section>
      <Link className="back-link" to="/">
        ← All restaurants
      </Link>

      <header className="restaurant-head">
        <h1>{restaurant.name}</h1>
        <p className="restaurant-head__desc">{restaurant.description}</p>
        <div className="restaurant-head__meta">
          <span className="rating">★ {restaurant.rating.toFixed(1)}</span>
          <span>🛵 {money(restaurant.deliveryFee)} delivery</span>
          <span>⏱ {restaurant.etaMinutes} min</span>
        </div>
      </header>

      {error && <p className="alert alert--error">{error}</p>}

      <nav className="categories">
        <button
          className={`chip${activeCategory === null ? " chip--active" : ""}`}
          type="button"
          onClick={() => setActiveCategory(null)}
        >
          All
        </button>
        {restaurant.categories.map((category) => (
          <button
            key={category.id}
            className={`chip${activeCategory === category.id ? " chip--active" : ""}`}
            type="button"
            onClick={() => setActiveCategory(category.id)}
          >
            {category.name}
          </button>
        ))}
      </nav>

      <div className="grid">
        {items.map((item) => (
          <ItemCard key={item.id} item={item} onAdd={(i) => handleAdd(i, 1)} onOpen={setModalItem} />
        ))}
      </div>

      {modalItem && (
        <ItemModal item={modalItem} onClose={() => setModalItem(null)} onAdd={handleAdd} />
      )}

      {toast && <div className="toast toast--show">{toast}</div>}
    </section>
  );
}
