import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Restaurant } from "../types";
import { money } from "../format";

export function Home() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .restaurants(q)
        .then((res) => {
          if (!active) return;
          setRestaurants(res.restaurants);
          setError("");
        })
        .catch((err) => active && setError(err.message))
        .finally(() => active && setLoading(false));
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <section>
      <div className="hero">
        <div>
          <h1>Delicious food, delivered fast</h1>
          <p>Order from local restaurants and track it all the way to your door.</p>
        </div>
        <span className="hero__emoji">🍕</span>
      </div>

      <div className="search search--wide">
        <span className="search__icon">🔍</span>
        <input
          className="search__input"
          type="search"
          placeholder="Search restaurants or dishes…"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
      </div>

      {error && <p className="alert alert--error">{error}</p>}

      <div className="menu-head">
        <h2>Restaurants</h2>
        <span className="menu-head__count">{loading ? "Loading…" : `${restaurants.length} nearby`}</span>
      </div>

      {!loading && restaurants.length === 0 && !error && (
        <p className="empty">No restaurants match your search.</p>
      )}

      <div className="grid grid--restaurants">
        {restaurants.map((restaurant) => (
          <Link className="restaurant-card" key={restaurant.id} to={`/restaurants/${restaurant.id}`}>
            <div className="restaurant-card__media">🏪</div>
            <div className="restaurant-card__body">
              <div className="restaurant-card__top">
                <h3>{restaurant.name}</h3>
                <span className="rating">★ {restaurant.rating.toFixed(1)}</span>
              </div>
              <p className="restaurant-card__desc">{restaurant.description}</p>
              <div className="restaurant-card__meta">
                <span>🛵 {money(restaurant.deliveryFee)}</span>
                <span>⏱ {restaurant.etaMinutes} min</span>
                <span>🍽 {restaurant.menuItemCount ?? 0} items</span>
                {!restaurant.isOpen && <span className="badge badge--closed">Closed</span>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
