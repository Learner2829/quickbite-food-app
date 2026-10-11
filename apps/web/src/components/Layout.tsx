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
            <span className="brand__logo">🐟</span>
            <span className="brand__name">QuickBite</span>
          </Link>

          <nav className="nav">
            <Link to="/">Fish Market</Link>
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
        <div className="container footer__grid">
          <div className="footer__col footer__brand">
            <Link className="brand" to="/">
              <span className="brand__logo">🐟</span>
              <span className="brand__name">QuickBite</span>
            </Link>
            <p>
              Fresh fish &amp; seafood from Ahmedabad's best markets — delivered straight to your door.
            </p>
          </div>

          <div className="footer__col">
            <h4>Discover</h4>
            <Link to="/">Fish Market</Link>
            <Link to="/">Fresh Fish &amp; Seafood</Link>
            <Link to="/">Top Collections</Link>
          </div>

          <div className="footer__col">
            <h4>For Business</h4>
            <Link to="/admin/restaurants">Partner restaurants</Link>
            <Link to="/rider">Become a rider</Link>
            <Link to="/login">Restaurant consulting</Link>
          </div>

          <div className="footer__col">
            <h4>Company</h4>
            <Link to="/login">Login</Link>
            <Link to="/orders">My Orders</Link>
            <Link to="/admin">Admin console</Link>
          </div>
        </div>

        <div className="container footer__bottom">
          <span>© {new Date().getFullYear()} QuickBite. All rights reserved.</span>
          <span>React · Express · Prisma — demo of a food delivery platform</span>
        </div>
      </footer>
    </div>
  );
}
