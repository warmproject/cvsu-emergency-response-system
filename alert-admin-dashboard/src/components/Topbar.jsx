import {
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";

export default function Topbar({
  title,
  subtitle,
  onMenu,
  theme,
  toggleTheme,
  openHelp,
  onRefresh,
  onLogout,
  loading,
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-button mobile-menu-btn"
          onClick={onMenu}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>

        <div className="topbar-copy">
          <span className="topbar-kicker">Dashboard</span>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="icon-button"
          onClick={onRefresh}
          aria-label="Refresh data"
          disabled={loading}
        >
          <RefreshCw size={18} className={loading ? "spin" : ""} />
        </button>

        <button
          type="button"
          className="icon-button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          type="button"
          className="icon-button"
          onClick={openHelp}
          aria-label="Open help"
        >
          <HelpCircle size={18} />
        </button>

        <button type="button" className="ghost-button topbar-logout" onClick={onLogout}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </header>
  );
}