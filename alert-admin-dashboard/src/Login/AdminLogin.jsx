import { useState } from "react";
import { supabase } from "../supabase/supabaseClient";
import {
  ArrowRight,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import SupportModal from "../components/SupportModal";

export default function AdminLogin({ onLoginSuccess, theme, toggleTheme }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data, error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (authError) {
        setError(authError.message);
        return;
      }

      const user = data?.user;

      if (!user) {
        setError("Login failed. No user returned.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Profile fetch error:", profileError);
        setError(
          "Logged in, but failed to load role. Check Supabase RLS."
        );
        return;
      }

      if (!profile) {
        setError("No profile found for this user.");
        return;
      }

      if (!["admin", "superadmin"].includes(profile.role)) {
        setError("Unauthorized access.");
        return;
      }

      // IMPORTANT: let App.jsx handle session
      await onLoginSuccess?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="orb orb-1" />
      <div className="orb orb-2" />

      <div className="auth-shell">
        {/* TOP BAR */}
        <header className="auth-topbar">
          <div className="brand-row">
            <div className="brand-mark">A</div>
            <div className="brand-copy">
              <span className="brand-kicker">Alert System</span>
              <strong>Admin Access</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-button"
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              className="icon-button"
              onClick={() => setShowModal(true)}
            >
              <HelpCircle size={18} />
            </button>
          </div>
        </header>

        {/* MAIN GRID */}
        <section className="auth-grid">
          {/* LEFT PANEL */}
          <article className="auth-intro panel">
            <div className="eyebrow">
              <ShieldCheck size={16} />
              Secure login
            </div>

            <div className="intro-copy">
              <h1>Fast, clean access for emergency administrators.</h1>
              <p>
                Manage alerts, monitor reports, and respond to support tickets
                from a focused workspace built for speed.
              </p>
            </div>

            {/* RESTORED FEATURE LIST */}
            <div className="feature-list">
              <div className="feature-chip">Admin / Superadmin only</div>
              <div className="feature-chip">Light and dark mode</div>
              <div className="feature-chip">Support modal included</div>
              <div className="feature-chip">Real-time dashboard</div>
            </div>
          </article>

          {/* RIGHT LOGIN CARD */}
          <article className="auth-card panel">
            {/* RESTORED HEADER */}
            <div className="card-head">
              <div>
                <span className="section-label">Sign in</span>
                <h2>Welcome back</h2>
                <p>Use your official account to continue.</p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="auth-form">
              <div className="field">
                <label htmlFor="admin-email">Email</label>
                <div className="field-control">
                  <Mail size={17} />
                  <input
                    id="admin-email"
                    type="email"
                    placeholder="admin@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="admin-password">Password</label>
                <div className="field-control">
                  <Lock size={17} />
                  <input
                    id="admin-password"
                    type={showPass ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="field-action"
                    onClick={() => setShowPass((v) => !v)}
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* RESTORED HELP ROW */}
              <div className="form-row">
                <span className="small-muted">
                  Need help with access or verification?
                </span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setShowModal(true)}
                >
                  Open support
                </button>
              </div>

              <button
                type="submit"
                className="primary-button"
                disabled={loading}
              >
                {loading ? (
                  "Signing in…"
                ) : (
                  <>
                    Continue <ArrowRight size={16} />
                  </>
                )}
              </button>

              {error && <div className="error-banner">{error}</div>}
            </form>
          </article>
        </section>
      </div>

      {showModal && (
        <SupportModal
          close={() => setShowModal(false)}
          user={null}
          initialEmail={email}
          initialIssueType="login_issue"
          title="Login help"
          helperText="Send a support request if you cannot sign in or the role check fails."
        />
      )}
    </main>
  );
}