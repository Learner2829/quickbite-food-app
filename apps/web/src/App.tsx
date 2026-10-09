import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useAuth } from "./context/AuthContext";
import { homePathForRole } from "./roles";
import { Home } from "./pages/Home";
import { RestaurantPage } from "./pages/RestaurantPage";
import { Checkout } from "./pages/Checkout";
import { Orders } from "./pages/Orders";
import { OrderTracking } from "./pages/OrderTracking";
import { Login } from "./pages/Login";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminOrders } from "./pages/admin/AdminOrders";
import { AdminRiders } from "./pages/admin/AdminRiders";
import { AdminRestaurants } from "./pages/admin/AdminRestaurants";
import { AdminUsers } from "./pages/admin/AdminUsers";
import { RiderLayout } from "./pages/rider/RiderLayout";
import { RiderDashboard } from "./pages/rider/RiderDashboard";

/** Route guard that also enforces the account role. */
function Guard({ roles, children }: { roles: string[]; children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loading">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathForRole(user.role)} replace />;
  return children;
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/restaurants/:id" element={<RestaurantPage />} />
        <Route
          path="/checkout"
          element={
            <Guard roles={["CUSTOMER"]}>
              <Checkout />
            </Guard>
          }
        />
        <Route
          path="/orders"
          element={
            <Guard roles={["CUSTOMER"]}>
              <Orders />
            </Guard>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <Guard roles={["CUSTOMER"]}>
              <OrderTracking />
            </Guard>
          }
        />
      </Route>

      <Route
        path="/rider"
        element={
          <Guard roles={["RIDER"]}>
            <RiderLayout />
          </Guard>
        }
      >
        <Route index element={<RiderDashboard />} />
      </Route>

      <Route
        path="/admin"
        element={
          <Guard roles={["ADMIN", "OWNER"]}>
            <AdminLayout />
          </Guard>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="riders" element={<AdminRiders />} />
        <Route path="restaurants" element={<AdminRestaurants />} />
        <Route path="users" element={<AdminUsers />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
