import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export function BottomNav() {
  const { user } = useAuth();
  const { cart, openCart } = useCart();
  const navigate = useNavigate();

  const count = cart?.count ?? 0;

  return (
    <nav className="tabbar" aria-label="Primary">
      <NavLink to="/" end className={({ isActive }) => `tabbar__item${isActive ? " is-active" : ""}`}>
        <span className="tabbar__icon">🏠</span>
        <span className="tabbar__label">Home</span>
      </NavLink>

      <NavLink
        to="/orders"
        className={({ isActive }) => `tabbar__item${isActive ? " is-active" : ""}`}
        onClick={(event) => {
          if (!user) {
            event.preventDefault();
            navigate("/login");
          }
        }}
      >
        <span className="tabbar__icon">🧾</span>
        <span className="tabbar__label">Orders</span>
      </NavLink>

      <button className="tabbar__item" type="button" onClick={openCart}>
        <span className="tabbar__icon">
          🛒
          {count > 0 && <span className="tabbar__badge">{count}</span>}
        </span>
        <span className="tabbar__label">Cart</span>
      </button>
    </nav>
  );
}
