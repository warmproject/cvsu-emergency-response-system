import { useMemo, useState } from "react";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import SupportModal from "./SupportModal";

import OverviewPage from "../pages/OverviewPage";
import AlertsPage from "../pages/AlertsPage";
import ReportsPage from "../pages/ReportsPage";
import TicketsPage from "../pages/TicketsPage";
import UsersPage from "../pages/UsersPage";

export default function Dashboard({
  user,
  theme,
  toggleTheme,
  onLogout,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [active, setActive] = useState("overview");
  const [showModal, setShowModal] = useState(false);

  const sectionCopy = useMemo(
    () => ({
      overview: {
        title: "Dashboard",
        subtitle: "Realtime system analytics and monitoring.",
      },

      alerts: {
        title: "Alerts",
        subtitle: "Realtime emergency alert monitoring.",
      },

      reports: {
        title: "Reports",
        subtitle: "Campus operational and security reports.",
      },

      tickets: {
        title: "Support Tickets",
        subtitle: "Technical and account support concerns.",
      },

      users: {
        title: "Users",
        subtitle: "Platform user management overview.",
      },
    }),
    []
  );

  const section = sectionCopy[active];

  function renderPage() {
    switch (active) {
      case "alerts":
        return <AlertsPage />;

      case "reports":
        return <ReportsPage />;

      case "tickets":
        return <TicketsPage />;

      case "users":
        return <UsersPage />;

      default:
        return <OverviewPage />;
    }
  }

  return (
    <div className="dashboard-shell">

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        active={active}
        onSelect={setActive}
        user={user}
        onLogout={onLogout}
      />

      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="dashboard-main">

        <Topbar
          title={section.title}
          subtitle={section.subtitle}
          theme={theme}
          toggleTheme={toggleTheme}
          onMenu={() => setSidebarOpen(true)}
          openHelp={() => setShowModal(true)}
          onLogout={onLogout}
        />

        <main className="dashboard-content">
          {renderPage()}
        </main>

      </div>

      {showModal && (
        <SupportModal
          close={() => setShowModal(false)}
          user={user}
          initialEmail={user?.email || ""}
          initialIssueType="account_problem"
          title="Need support?"
          helperText="Send a ticket regarding admin access or system problems."
        />
      )}

    </div>
  );
}