import { useEffect, useMemo, useState, useCallback } from "react";

import {
  AlertTriangle,
  Users2,
  ShieldAlert,
  Activity,
  Clock3,
  Radio,
  FileText,
  Ticket,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

import { supabase } from "../supabase/supabaseClient";
import "../styles/overview.css";

const TIME_ZONE = "Asia/Manila";

const CHART_COLORS = {
  alerts: "#2563eb",
  reports: "#10b981",
  tickets: "#f59e0b",
  messages: "#8b5cf6",
};

function formatTime(date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function humanize(value = "") {
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function truncate(text = "", max = 72) {
  const safeText = String(text).trim();

  if (safeText.length <= max) return safeText;

  return `${safeText.slice(0, max - 1)}…`;
}

export default function OverviewPage() {
  const [loading, setLoading] = useState(true);

  const [chartRange, setChartRange] = useState("daily");

  const [stats, setStats] = useState({
    pendingAlerts: 0,
    resolvedAlerts: 0,
    acknowledgedAlerts: 0,
    cancelledAlerts: 0,
    activeReports: 0,
    openTickets: 0,
    totalUsers: 0,
  });

  const [activitySources, setActivitySources] = useState({
    alerts: [],
    reports: [],
    tickets: [],
    messages: [],
  });

  /* =========================
     LOAD DATA
  ========================= */

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      let startDate = new Date();

      if (chartRange === "daily") {
        startDate.setDate(startDate.getDate() - 6);
      }

      if (chartRange === "monthly") {
        startDate.setMonth(startDate.getMonth() - 11);
      }

      if (chartRange === "yearly") {
        startDate.setFullYear(startDate.getFullYear() - 4);
      }

      startDate.setHours(0, 0, 0, 0);

      const [
        pendingAlertsRes,
        resolvedAlertsRes,
        acknowledgedAlertsRes,
        cancelledAlertsRes,
        openReportsRes,
        openTicketsRes,
        usersRes,
        alertsRes,
        reportsRes,
        ticketsRes,
        messagesRes,
      ] = await Promise.all([
        supabase
          .from("alerts")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),

        supabase
          .from("alerts")
          .select("id", { count: "exact", head: true })
          .eq("status", "resolved"),

        supabase
          .from("alerts")
          .select("id", { count: "exact", head: true })
          .eq("status", "acknowledged"),

        supabase
          .from("alerts")
          .select("id", { count: "exact", head: true })
          .eq("status", "cancelled"),

        supabase
          .from("reports")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "in_progress"]),

        supabase
          .from("support_tickets")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "in_progress"]),

        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true }),

        supabase
          .from("alerts")
          .select("*")
          .gte("created_at", startDate.toISOString()),

        supabase
          .from("reports")
          .select("*")
          .gte("created_at", startDate.toISOString()),

        supabase
          .from("support_tickets")
          .select("*")
          .gte("created_at", startDate.toISOString()),

        supabase
          .from("messages")
          .select("*")
          .gte("created_at", startDate.toISOString()),
      ]);

      setStats({
        pendingAlerts: pendingAlertsRes.count || 0,
        resolvedAlerts: resolvedAlertsRes.count || 0,
        acknowledgedAlerts: acknowledgedAlertsRes.count || 0,
        cancelledAlerts: cancelledAlertsRes.count || 0,
        activeReports: openReportsRes.count || 0,
        openTickets: openTicketsRes.count || 0,
        totalUsers: usersRes.count || 0,
      });

      setActivitySources({
        alerts: alertsRes.data || [],
        reports: reportsRes.data || [],
        tickets: ticketsRes.data || [],
        messages: messagesRes.data || [],
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [chartRange]);

  /* =========================
     INITIAL + AUTO REFRESH
  ========================= */

  useEffect(() => {
    loadData();

    const interval = setInterval(() => {
      loadData();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadData]);

  /* =========================
     CHART DATA
  ========================= */

  const activityTrendData = useMemo(() => {
    const buckets = [];

    const now = new Date();

    if (chartRange === "daily") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();

        d.setDate(now.getDate() - i);

        buckets.push({
          key: d.toDateString(),
          name: d.toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
          }),
          alerts: 0,
          reports: 0,
          tickets: 0,
          messages: 0,
        });
      }
    }

    if (chartRange === "monthly") {
      for (let i = 11; i >= 0; i--) {
        const d = new Date();

        d.setMonth(now.getMonth() - i);

        buckets.push({
          key: `${d.getFullYear()}-${d.getMonth()}`,
          name: d.toLocaleDateString("en-PH", {
            month: "short",
          }),
          alerts: 0,
          reports: 0,
          tickets: 0,
          messages: 0,
        });
      }
    }

    if (chartRange === "yearly") {
      for (let i = 4; i >= 0; i--) {
        const d = new Date();

        d.setFullYear(now.getFullYear() - i);

        buckets.push({
          key: `${d.getFullYear()}`,
          name: `${d.getFullYear()}`,
          alerts: 0,
          reports: 0,
          tickets: 0,
          messages: 0,
        });
      }
    }

    const map = new Map(buckets.map((b) => [b.key, b]));

    const addData = (items, type) => {
      items.forEach((item) => {
        const d = new Date(item.created_at);

        let key = "";

        if (chartRange === "daily") {
          key = d.toDateString();
        }

        if (chartRange === "monthly") {
          key = `${d.getFullYear()}-${d.getMonth()}`;
        }

        if (chartRange === "yearly") {
          key = `${d.getFullYear()}`;
        }

        const bucket = map.get(key);

        if (bucket) {
          bucket[type] += 1;
        }
      });
    };

    addData(activitySources.alerts, "alerts");
    addData(activitySources.reports, "reports");
    addData(activitySources.tickets, "tickets");
    addData(activitySources.messages, "messages");

    return buckets;
  }, [activitySources, chartRange]);

  const peakActivity = useMemo(() => {
    return Math.max(
      ...activityTrendData.map(
        (d) => d.alerts + d.reports + d.tickets + d.messages
      ),
      0
    );
  }, [activityTrendData]);

  const activityToday =
    activitySources.alerts.length +
    activitySources.reports.length +
    activitySources.tickets.length +
    activitySources.messages.length;

  const totalAlerts =
    stats.pendingAlerts +
    stats.acknowledgedAlerts +
    stats.resolvedAlerts +
    stats.cancelledAlerts;

  const closedAlerts =
    stats.resolvedAlerts + stats.cancelledAlerts;

  const resolutionRate = totalAlerts
    ? Math.round((closedAlerts / totalAlerts) * 100)
    : 0;

  const currentWorkload =
    stats.pendingAlerts +
    stats.acknowledgedAlerts +
    stats.activeReports +
    stats.openTickets;

  const isEmergency = stats.pendingAlerts > 0;

  return (
    <div className="overview-page">
      <section className="overview-banner">
        <div className="overview-banner-copy">
          <div className="overview-kicker">
            <Radio size={16} />
            <span>Emergency Operations Dashboard</span>
          </div>

          <h1>Live Campus Activity Overview</h1>

          <p>
            Real-time analytics of alerts, reports, tickets, and communications.
          </p>
        </div>

        <div className={`system-status ${isEmergency ? "danger" : ""}`}>
          <div className="status-live">
            <div className={`status-dot ${isEmergency ? "red" : ""}`} />

            <span>
              {isEmergency ? "ACTIVE WORKLOAD" : "SYSTEM STABLE"}
            </span>
          </div>

          <strong>{currentWorkload}</strong>

          <p>Current workload across the system</p>
        </div>
      </section>

      {loading && (
        <div className="loading-state">
          Loading dashboard...
        </div>
      )}

      {!loading && (
        <>
          {/* KPI GRID */}

          <section className="analytics-grid">
            <div className="analytics-card">
              <div className="analytics-icon analytics-danger">
                <AlertTriangle />
              </div>

              <div className="analytics-card-content">
                <strong>{stats.pendingAlerts}</strong>
                <span>Pending Alerts</span>
                <small>Needs immediate response</small>
              </div>
            </div>

            <div className="analytics-card">
              <div className="analytics-icon analytics-primary">
                <Activity />
              </div>

              <div className="analytics-card-content">
                <strong>{activityToday}</strong>
                <span>Total Activity</span>
                <small>Live activity records</small>
              </div>
            </div>

            <div className="analytics-card">
              <div className="analytics-icon analytics-success">
                <ShieldAlert />
              </div>

              <div className="analytics-card-content">
                <strong>{resolutionRate}%</strong>
                <span>Resolution Rate</span>
                <small>Resolved vs total alerts</small>
              </div>
            </div>

            <div className="analytics-card">
              <div className="analytics-icon analytics-info">
                <Users2 />
              </div>

              <div className="analytics-card-content">
                <strong>{stats.totalUsers}</strong>
                <span>Total Users</span>
                <small>Profiles registered</small>
              </div>
            </div>
          </section>

          {/* TREND */}

          <section className="panel trend-panel">
            <div className="panel-header">
              <div>
                <h3>Activity Trend</h3>

                <span className="panel-subtitle">
                  Live analytics overview
                </span>
              </div>

              <div className="trend-controls">
                <button
                  className={chartRange === "daily" ? "active" : ""}
                  onClick={() => setChartRange("daily")}
                >
                  Daily
                </button>

                <button
                  className={chartRange === "monthly" ? "active" : ""}
                  onClick={() => setChartRange("monthly")}
                >
                  Monthly
                </button>

                <button
                  className={chartRange === "yearly" ? "active" : ""}
                  onClick={() => setChartRange("yearly")}
                >
                  Yearly
                </button>
              </div>
            </div>

            <div className="trend-summary">
              <div className="trend-mini-card">
                <span>Peak Activity</span>
                <strong>{peakActivity}</strong>
              </div>

              <div className="trend-mini-card">
                <span>Auto Refresh</span>
                <strong>30s</strong>
              </div>
            </div>

            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={activityTrendData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />

                  <XAxis dataKey="name" />

                  <YAxis allowDecimals={false} />

                  <Tooltip />

                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="alerts"
                    stroke={CHART_COLORS.alerts}
                    strokeWidth={3}
                  />

                  <Line
                    type="monotone"
                    dataKey="reports"
                    stroke={CHART_COLORS.reports}
                    strokeWidth={3}
                  />

                  <Line
                    type="monotone"
                    dataKey="tickets"
                    stroke={CHART_COLORS.tickets}
                    strokeWidth={3}
                  />

                  <Line
                    type="monotone"
                    dataKey="messages"
                    stroke={CHART_COLORS.messages}
                    strokeWidth={3}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}
    </div>
  );
}