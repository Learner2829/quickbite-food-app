import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { CartDrawer } from "./CartDrawer";
import { BottomNav } from "./BottomNav";
import { InstallPrompt } from "./InstallPrompt";

export function Layout() {
  const { user, logout } = useAuth();
  const { cart, openCart } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container header__inner">
          <Link className="brand" to="/">
            <span className="brand__logo">🍔</span>
            <span className="brand__name">QuickBite</span>
          </Link>

          <nav className="nav">
            <Link to="/">Restaurants</Link>
            {user && <Link to="/orders">My Orders</Link>}
          </nav>

          <div className="header__actions">
            {user ? (
              <>
                <span className="header__user">Hi, {user.name.split(" ")[0]}</span>
                <button className="btn btn--ghost btn--sm" type="button" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <Link className="btn btn--ghost btn--sm" to="/login">
                Sign in
              </Link>
            )}

            <button className="cart-btn" type="button" onClick={openCart} aria-label="Open cart">
              🛒
              {cart && cart.count > 0 && <span className="cart-btn__count">{cart.count}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="container main">
        <Outlet />
      </main>

      <InstallPrompt />
      <CartDrawer />
      <BottomNav />

      <footer className="footer">
        QuickBite demo · React + Express + Prisma · menu, cart, checkout &amp; tracking
      </footer>
    </div>
  );
}
