import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homePathForRole } from "../roles";
import type { Portal } from "../types";

interface PortalOption {
  id: Portal;
  label: string;
  icon: string;
  tagline: string;
  demoEmail: string;
  demoName: string;
}

const PORTALS: PortalOption[] = [
  {
    id: "USER",
    label: "User",
    icon: "🐟",
    tagline: "Order seafood & track deliveries",
    demoEmail: "customer@quickbite.dev",
    demoName: "Priyanka Mehta"
  },
  {
    id: "RIDER",
    label: "Rider",
    icon: "🛵",
    tagline: "Handle orders allocated to you",
    demoEmail: "rider@quickbite.dev",
    demoName: "Rohit Sharma"
  },
  {
    id: "ADMIN",
    label: "Admin",
    icon: "🛡️",
    tagline: "Manage everything & allocate orders",
    demoEmail: "admin@quickbite.dev",
    demoName: "Platform Admin"
  }
];

export function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";

  const [portal, setPortal] = useState<Portal>("USER");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const active = PORTALS.find((p) => p.id === portal)!;

  const choosePortal = (next: Portal) => {
    setPortal(next);
    setError("");
    if (next !== "USER") setMode("login");
  };

  const useDemo = () => {
    setEmail(active.demoEmail);
    setPassword("password123");
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (portal === "USER" && mode === "register") {
        await register({ name, email, password });
        navigate(redirectTo, { replace: true });
        return;
      }
      const user = await login(email, password, portal);
      navigate(portal === "USER" ? redirectTo : homePathForRole(user.role), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`auth auth--${portal.toLowerCase()}`}>
      <div className={`card auth__card auth__card--${portal.toLowerCase()}`}>
        <Link className="brand brand--center" to="/">
          <span className="brand__logo">🐟</span>
          <span className="brand__name">QuickBite</span>
        </Link>

        <div className="portal-tabs" role="tablist" aria-label="Choose account type">
          {PORTALS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={portal === option.id}
              className={`portal-tab${portal === option.id ? " is-active" : ""}`}
              onClick={() => choosePortal(option.id)}
            >
              <span className="portal-tab__icon">{option.icon}</span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <p className="portal-tagline">{active.tagline}</p>

        <h1>
          {portal === "USER" && mode === "register"
            ? "Create your account"
            : `${active.label} sign in`}
        </h1>

        <form onSubmit={submit}>
          {portal === "USER" && mode === "register" && (
            <label className="input input--full">
              <span>Full name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                required
              />
            </label>
          )}

          <label className="input input--full">
            <span>{portal === "USER" ? "Email" : `${active.label} email`}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={active.demoEmail}
              autoComplete="username"
              required
            />
          </label>

          <label className="input input--full">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </label>

          {error && <p className="alert alert--error">{error}</p>}

          <button className="btn btn--primary btn--block" type="submit" disabled={submitting}>
            {submitting
              ? "Please wait…"
              : portal === "USER" && mode === "register"
                ? "Create account"
                : `Sign in as ${active.label}`}
          </button>
        </form>

        {portal === "USER" && (
          <p className="auth__switch">
            {mode === "login" ? "New to QuickBite?" : "Already have an account?"}{" "}
            <button
              className="link-btn"
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        )}

        <div className="auth__demo">
          <p className="muted">
            {active.icon} Demo {active.label.toLowerCase()} account — {active.demoName}
          </p>
          <code>
            {active.demoEmail} / password123
          </code>
          <button className="link-btn auth__demo-fill" type="button" onClick={useDemo}>
            Fill demo credentials
          </button>
        </div>

        {portal !== "USER" && (
          <p className="auth__switch">
            <Link className="link" to="/">
              ← Back to the store
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
