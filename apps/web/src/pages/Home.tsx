import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Restaurant } from "../types";
import { money } from "../format";

const CATEGORIES = [
  {
    label: "Fresh Fish",
    emoji: "🐟",
    desc: "Rohu, Katla, Surmai, Pomfret & more",
    grad: "linear-gradient(135deg, #cfe8f5, #a6cfe3)",
    query: "fish"
  },
  {
    label: "Prawns & Shrimp",
    emoji: "🦐",
    desc: "Tiger, Vannamei & Scampi prawns",
    grad: "linear-gradient(135deg, #ffd9c9, #ffb899)",
    query: "prawn"
  },
  {
    label: "Crabs & Lobsters",
    emoji: "🦀",
    desc: "Wild-caught, delivered fresh",
    grad: "linear-gradient(135deg, #fce4d6, #f5c6a8)",
    query: "crab"
  },
  {
    label: "Other Seafood",
    emoji: "🦑",
    desc: "Squid, octopus, Bombay duck & more",
    grad: "linear-gradient(135deg, #e3d9f5, #c8b9e6)",
    query: "seafood"
  }
];

const LOCALITIES = ["Ashram Road", "CG Road", "Ellisbridge", "SG Highway", "Satellite", "Sindhu Bhavan"];

const COLLECTIONS = [
  { title: "Ocean Fresh Catch", emoji: "🐟" },
  { title: "Prawn Specials", emoji: "🦐" },
  { title: "Shellfish Feast", emoji: "🦀" },
  { title: "Today's Must-Try", emoji: "⭐" }
];

function scrollToRestaurants() {
  document.getElementById("trending")?.scrollIntoView({ behavior: "smooth" });
}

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

  const pickCategory = (query: string) => {
    if (query) {
      setQ(query);
      scrollToRestaurants();
    } else {
      scrollToRestaurants();
    }
  };

  return (
    <section className="home">
      {/* Zomato-style hero */}
      <div className="zh-hero">
        <div className="container zh-hero__inner">
          <span className="zh-hero__badge">🐟 Ocean-fresh, delivered fast</span>
          <h1 className="zh-hero__title">Find the freshest fish &amp; seafood near you</h1>
          <p className="zh-hero__sub">
            Order from your local fish market and track it all the way to your doorstep.
          </p>

          <div className="zh-search">
            <span className="zh-search__loc">📍 Ahmedabad</span>
            <span className="zh-search__divider" />
            <span className="zh-search__icon">🔍</span>
            <input
              className="zh-search__input"
              type="search"
              placeholder="Search for restaurant, cuisine or a dish"
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="container">
        {/* Category cards */}
        <div className="zh-cats">
          {CATEGORIES.map((cat) => (
            <button
              className="zh-cat"
              type="button"
              key={cat.label}
              style={{ background: cat.grad }}
              onClick={() => pickCategory(cat.query)}
            >
              <span className="zh-cat__emoji">{cat.emoji}</span>
              <span className="zh-cat__label">{cat.label}</span>
              <span className="zh-cat__desc">{cat.desc}</span>
            </button>
          ))}
        </div>

        {error && <p className="alert alert--error">{error}</p>}

        {/* Collections */}
        <section className="zh-section">
          <div className="zh-head">
            <div>
              <h2 className="zh-head__title">Collections</h2>
              <p className="zh-head__sub">Explore curated lists of top seafood markets and catches near you</p>
            </div>
            <Link className="zh-head__more" to="/">All collections ↗</Link>
          </div>
          <div className="zh-coll-row">
            {restaurants.slice(0, 4).map((restaurant, index) => (
              <Link className="zh-coll" key={restaurant.id} to={`/restaurants/${restaurant.id}`}>
                <span className="zh-coll__emoji">{COLLECTIONS[index % COLLECTIONS.length].emoji}</span>
                <span className="zh-coll__title">{COLLECTIONS[index % COLLECTIONS.length].title}</span>
                <span className="zh-coll__meta">{restaurant.menuItemCount ?? 0} items · {restaurant.name}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Popular localities */}
        <section className="zh-section">
          <div className="zh-head">
            <div>
              <h2 className="zh-head__title">Popular localities for fresh fish in Ahmedabad</h2>
              <p className="zh-head__sub">Explore seafood markets in your favourite neighbourhood</p>
            </div>
          </div>
          <div className="zh-locality">
            {LOCALITIES.map((place) => (
              <button className="zh-locality__chip" type="button" key={place} onClick={scrollToRestaurants}>
                <span>{place}</span>
                <span className="zh-locality__count">{restaurants.length} places</span>
              </button>
            ))}
          </div>
        </section>

        {/* Trending restaurants - Zomato style cards */}
        <section className="zh-section" id="trending">
          <div className="zh-head">
            <div>
              <h2 className="zh-head__title">
                {q ? `Results for "${q}"` : "Trending restaurants near you"}
              </h2>
              <p className="zh-head__sub">
                {loading ? "Looking for fresh catches…" : `${restaurants.length} nearby`}
              </p>
            </div>
          </div>

          {!loading && restaurants.length === 0 && !error && (
            <p className="empty">No restaurants match your search.</p>
          )}

          <div className="zh-grid">
            {restaurants.map((restaurant) => (
              <Link className="zr-card" key={restaurant.id} to={`/restaurants/${restaurant.id}`}>
                <div className="zr-card__media">
                  <span className="zr-card__emoji">🐟</span>
                  {!restaurant.isOpen && <span className="zr-card__closed">Closed</span>}
                </div>
                <div className="zr-card__body">
                  <div className="zr-card__top">
                    <h3 className="zr-card__name">{restaurant.name}</h3>
                    <span className="zr-card__rating">★ {restaurant.rating.toFixed(1)}</span>
                  </div>
                  <p className="zr-card__desc">{restaurant.description}</p>
                  <p className="zr-card__meta">
                    <span>🛵 {money(restaurant.deliveryFee)} delivery fee</span>
                    <span>⏱ {restaurant.etaMinutes} min</span>
                    <span>🍴 {restaurant.menuItemCount ?? 0} items</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* App download band */}
        <section className="zh-app">
          <div className="zh-app__text">
            <h2>Get the QuickBite app</h2>
            <p>
              We will send you a link, open it on your phone to download the app. Order fresh
              seafood faster and follow your rider right to your door.
            </p>
            <div className="zh-app__stores">
              <span className="zh-store"> App Store</span>
              <span className="zh-store"> Google Play</span>
            </div>
          </div>
          <div className="zh-app__phone">
            <span className="zh-app__qr">🛵</span>
            <span className="zh-app__phone-emoji">📱</span>
          </div>
        </section>
      </div>
    </section>
  );
}