import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function RiderLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="staff staff--rider">
      <header className="rider-bar">
        <div className="rider-bar__brand">
          <span className="rider-bar__logo">🛵</span>
          <span>
            QuickBite
            <small>Rider app</small>
          </span>
        </div>
        <nav className="rider-bar__nav">
          <NavLink
            to="/rider"
            end
            className={({ isActive }) => `rider-bar__link${isActive ? " is-active" : ""}`}
          >
            Deliveries
          </NavLink>
        </nav>
        <div className="rider-bar__user">
          <span>{user?.name}</span>
          <button className="btn btn--ghost btn--sm" type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>
      <div className="staff__content staff__content--wide">
        <Outlet />
      </div>
    </div>
  );
}
