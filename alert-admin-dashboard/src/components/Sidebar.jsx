import {
  AlertTriangle,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Ticket,
  Users2,
  X,
} from "lucide-react";

export default function Sidebar({ open, onClose, active, onSelect, user, onLogout }) {
  const items = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "alerts", label: "Alerts", icon: AlertTriangle },
    { key: "reports", label: "Reports", icon: FileText },
    { key: "tickets", label: "Tickets", icon: Ticket },
    { key: "users", label: "Users", icon: Users2 },
  ];

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="sidebar-head">
        <div className="brand-row">
          <div className="brand-mark">A</div>
          <div className="brand-copy">
            <span className="brand-kicker">Alert System</span>
            <strong>Admin Panel</strong>
          </div>
        </div>

        <button
          type="button"
          className="icon-button sidebar-close"
          onClick={onClose}
          aria-label="Close sidebar"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="nav-list">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              className={`nav-item ${active === item.key ? "active" : ""}`}
              onClick={() => {
                onSelect(item.key);
                onClose?.();
              }}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <span>Signed in as</span>
          <strong>{user?.email || "Administrator"}</strong>
        </div>

        <button type="button" className="ghost-button" onClick={onLogout}>
          <LogOut size={16} />
          Sign out
        </button>

        <div className="sidebar-hint">
          <LifeBuoy size={16} />
          Use support for access or system issues.
        </div>
      </div>
    </aside>
  );
}