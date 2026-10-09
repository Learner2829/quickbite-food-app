import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const LINKS = [
  { to: "/admin", label: "Dashboard", icon: "📊", end: true },
  { to: "/admin/orders", label: "Orders", icon: "🧾", end: false },
  { to: "/admin/riders", label: "Riders", icon: "🛵", end: false },
  { to: "/admin/restaurants", label: "Restaurants", icon: "🏪", end: false },
  { to: "/admin/users", label: "Users", icon: "👥", end: false }
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="staff staff--admin">
      <aside className="staff__sidebar">
        <div className="staff__brand">
          <span className="staff__brand-logo">🛡️</span>
          <span className="staff__brand-text">
            QuickBite
            <small>Admin console</small>
          </span>
        </div>

        <nav className="staff__nav">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `staff__link${isActive ? " is-active" : ""}`}
            >
              <span className="staff__link-icon">{link.icon}</span>
              <span className="staff__link-label">{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="staff__user">
          <div className="staff__user-info">
            <strong>{user?.name}</strong>
            <small>{user?.role}</small>
          </div>
          <button className="btn btn--ghost btn--sm" type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <div className="staff__main">
        <div className="staff__content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
