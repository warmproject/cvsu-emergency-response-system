import { useEffect, useState } from "react";
import { supabase } from "./supabase/supabaseClient";
import AdminLogin from "./Login/AdminLogin";
import Dashboard from "./components/Dashboard";

const THEME_KEY = "alert-admin-theme";

export default function App() {
  const [user, setUser] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);

  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    return localStorage.getItem(THEME_KEY) || "light";
  });

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      setSessionReady(false);

      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error) {
        console.error("Session error:", error.message);
      }

      setUser(data.session?.user ?? null);
      setSessionReady(true);
    };

    bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        setUser(session?.user ?? null);
      }

      if (event === "SIGNED_OUT") {
        setUser(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  if (!sessionReady) {
    return (
      <div className={`app-shell theme-${theme}`}>
        <div className="boot-screen">
          <div className="boot-card">Loading session…</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-shell theme-${theme}`}>
      {user ? (
        <Dashboard
          user={user}
          theme={theme}
          toggleTheme={toggleTheme}
          onLogout={handleLogout}
        />
      ) : (
        <AdminLogin theme={theme} toggleTheme={toggleTheme} />
      )}
    </div>
  );
}