// src/pages/AlertsPage.jsx

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase/supabaseClient";

import {
  AlertTriangle,
  Clock3,
  CheckCircle2,
  MapPin,
  User2,
  ShieldCheck,
  X,
  Radio,
  Filter,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../styles/alerts.css";

/* =========================
   CVSU INDANG CENTER
========================= */
const CVSU_CENTER = [14.1989, 120.8816];

/* =========================
   BLINKING MARKER
========================= */
const blinkingMarker = (status = "pending") =>
  L.divIcon({
    className: "",
    html: `
      <div class="alert-marker-wrapper">
        <div class="alert-marker-pulse ${status}"></div>
        <div class="alert-marker-core ${status}"></div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

/* =========================
   AUTO CENTER MAP
========================= */
function RecenterMap({ alerts }) {
  const map = useMap();

  useEffect(() => {
    if (!alerts.length) return;

    const bounds = L.latLngBounds(
      alerts
        .filter((a) => a.latitude && a.longitude)
        .map((a) => [a.latitude, a.longitude])
    );

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [60, 60] });
    }
  }, [alerts, map]);

  return null;
}

function humanize(value = "") {
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(false);

  // List Filters & Pagination
  const [filterStatus, setFilterStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 15;

  /* =========================
     LOAD USER
  ========================= */
  useEffect(() => {
    async function getUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      setCurrentUser(data);
    }
    getUser();
  }, []);

  /* =========================
     LOAD ALERTS & REALTIME
  ========================= */
  useEffect(() => {
    async function fetchAlerts() {
      const { data, error } = await supabase
        .from("alerts")
        .select(`
          *,
          profile:user_id (
            id, full_name, email, student_number, department, phone_number
          ),
          resolver:resolved_by ( full_name ),
          canceller:cancelled_by ( full_name )
        `)
        .order("created_at", { ascending: false });

      if (error) console.error(error);
      setAlerts(data || []);
      setLoading(false);
    }

    fetchAlerts();

    const channel = supabase
      .channel("alerts-live-channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "alerts" },
        () => {
          fetchAlerts(); // Re-fetch to get relations on change
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  /* =========================
     STATS
  ========================= */
  const stats = useMemo(() => {
    return {
      total: alerts.length,
      pending: alerts.filter((a) => a.status === "pending").length,
      acknowledged: alerts.filter((a) => a.status === "acknowledged").length,
      resolved: alerts.filter((a) => a.status === "resolved").length,
      cancelled: alerts.filter((a) => a.status === "cancelled").length,
    };
  }, [alerts]);

  /* =========================
     FILTER & PAGINATE LIST
  ========================= */
  const filteredAlerts = useMemo(() => {
    if (filterStatus === "all") return alerts;
    return alerts.filter((a) => a.status === filterStatus);
  }, [alerts, filterStatus]);

  const totalPages = Math.ceil(filteredAlerts.length / ITEMS_PER_PAGE) || 1;
  const paginatedAlerts = filteredAlerts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus]);

  /* =========================
     MAP SPECIFIC ALERTS
  ========================= */
  // ONLY display pending & acknowledged on the map
  const activeMapAlerts = alerts.filter(
    (a) =>
      a.latitude &&
      a.longitude &&
      (a.status === "pending" || a.status === "acknowledged")
  );

  /* =========================
     OPEN & AUTO-ACKNOWLEDGE
  ========================= */
  async function handleOpenAlert(alert) {
    setSelectedAlert(alert);

    if (alert.status === "pending") {
      // Optimistic UI update
      setAlerts((prev) =>
        prev.map((item) =>
          item.id === alert.id ? { ...item, status: "acknowledged" } : item
        )
      );
      setSelectedAlert((prev) => ({ ...prev, status: "acknowledged" }));

      // Update DB
      await supabase
        .from("alerts")
        .update({ status: "acknowledged" })
        .eq("id", alert.id);
    }
  }

  /* =========================
     RESOLVE ALERT
  ========================= */
  async function resolveAlert(alertId) {
    try {
      if (!currentUser) return;
      setResolving(true);

      const { error } = await supabase
        .from("alerts")
        .update({
          status: "resolved",
          resolved_by: currentUser.id,
        })
        .eq("id", alertId);

      if (error) {
        console.error(error);
        return;
      }

      setAlerts((prev) =>
        prev.map((item) =>
          item.id === alertId
            ? {
                ...item,
                status: "resolved",
                resolved_by: currentUser.id,
                resolver: { full_name: currentUser.full_name },
              }
            : item
        )
      );

      setSelectedAlert((prev) =>
        prev
          ? {
              ...prev,
              status: "resolved",
              resolved_by: currentUser.id,
              resolver: { full_name: currentUser.full_name },
            }
          : null
      );
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="alerts-page">
      {/* HEADER */}
      <section className="alerts-banner panel">
        <div className="alerts-banner-copy">
          <div className="alerts-kicker eyebrow">
            <Radio size={15} color="#ef4444" />
            <span>Live Emergency Monitoring</span>
          </div>
          <h1>Campus Emergency Alert Map</h1>
          <p>
            Monitor emergency alerts across CvSU Indang in real-time with precise
            location plotting and live responder tracking.
          </p>
        </div>

        <div className="alerts-summary">
          <div className="summary-card">
            <strong>{stats.pending}</strong>
            <span>Pending</span>
          </div>
          <div className="summary-card">
            <strong>{stats.acknowledged}</strong>
            <span>Acknowledged</span>
          </div>
          <div className="summary-card">
            <strong>{stats.resolved}</strong>
            <span>Resolved</span>
          </div>
        </div>
      </section>

      {/* MAP PANEL */}
      <section className="alerts-map-panel panel">
        <div className="panel-header">
          <div>
            <h3>Live Alert Locations</h3>
            <span className="panel-subtitle">
              Displaying pending and acknowledged emergencies
            </span>
          </div>
        </div>

        {loading ? (
          <div className="alerts-loading">Loading emergency alerts...</div>
        ) : (
          <div className="map-wrapper">
            <MapContainer
              center={CVSU_CENTER}
              zoom={17}
              scrollWheelZoom
              className="alerts-map"
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <RecenterMap alerts={activeMapAlerts} />

              {activeMapAlerts.map((alert) => (
                <Marker
                  key={alert.id}
                  position={[alert.latitude, alert.longitude]}
                  icon={blinkingMarker(alert.status)}
                  eventHandlers={{
                    click: () => handleOpenAlert(alert), // Also auto-acknowledges on map pin click
                  }}
                >
                  <Popup>
                    <div className="popup-card">
                      <div className="popup-top">
                        <span className={`popup-status status-${alert.status}`}>
                          {humanize(alert.status)}
                        </span>
                      </div>
                      <strong>{humanize(alert.type)} Emergency</strong>
                      <div className="popup-info">
                        <span>
                          <User2 size={14} />
                          {alert.profile?.full_name || "Unknown User"}
                        </span>
                        <span>
                          <MapPin size={14} />
                          {alert.latitude?.toFixed(5)}, {alert.longitude?.toFixed(5)}
                        </span>
                      </div>
                      <button
                        className="primary-button"
                        style={{ width: "100%", marginTop: "10px" }}
                        onClick={() => handleOpenAlert(alert)}
                      >
                        View Full Details
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </section>

      {/* ALERT LIST PANEL */}
      <section className="alerts-list-panel panel">
        <div className="panel-header list-panel-header">
          <div>
            <h3>Alert Directory</h3>
            <span className="panel-subtitle">All system alerts & history</span>
          </div>

          <div className="filter-controls">
            <Filter size={16} />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="status-select"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="alerts-list">
          {paginatedAlerts.length === 0 ? (
            <div className="empty-state">No alerts found for this filter.</div>
          ) : (
            paginatedAlerts.map((item) => (
              <div
                key={item.id}
                className="alert-row"
                onClick={() => handleOpenAlert(item)}
              >
                <div className="alert-row-left">
                  <div className={`alert-row-icon status-${item.status}`}>
                    <AlertTriangle size={18} />
                  </div>
                  <div className="alert-row-copy">
                    <strong>{humanize(item.type)} Emergency</strong>
                    <p>
                      {item.profile?.full_name || "Unknown User"} •{" "}
                      {formatDate(item.created_at)}
                    </p>
                  </div>
                </div>
                <div className="alert-row-right">
                  <span className={`status-badge status-${item.status}`}>
                    {humanize(item.status)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div className="pagination-controls">
            <button
              className="icon-button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="page-indicator">
              Page {currentPage} of {totalPages}
            </span>
            <button
              className="icon-button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </section>

      {/* MODAL */}
      {selectedAlert && (
        <div className="modal-overlay" onClick={() => setSelectedAlert(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-top">
                <div className={`modal-icon status-${selectedAlert.status}`}>
                  <AlertTriangle size={32} />
                </div>
                <div>
                  <h3>{humanize(selectedAlert.type)} Emergency</h3>
                  <span className={`status-badge status-${selectedAlert.status}`}>
                    {humanize(selectedAlert.status)}
                  </span>
                </div>
              </div>
              <button
                className="icon-button"
                onClick={() => setSelectedAlert(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-form">
              <div className="modal-grid">
                <div className="modal-card">
                  <span>Sender</span>
                  <strong>{selectedAlert.profile?.full_name || "Unknown"}</strong>
                </div>
                <div className="modal-card">
                  <span>Email</span>
                  <strong>{selectedAlert.profile?.email || "N/A"}</strong>
                </div>
                <div className="modal-card">
                  <span>Student Number</span>
                  <strong>{selectedAlert.profile?.student_number || "N/A"}</strong>
                </div>
                <div className="modal-card">
                  <span>Department</span>
                  <strong>{selectedAlert.profile?.department || "N/A"}</strong>
                </div>
                <div className="modal-card">
                  <span>Coordinates</span>
                  <strong>
                    {selectedAlert.latitude?.toFixed(6)},{" "}
                    {selectedAlert.longitude?.toFixed(6)}
                  </strong>
                </div>
                <div className="modal-card">
                  <span>Created At</span>
                  <strong>{formatDate(selectedAlert.created_at)}</strong>
                </div>
              </div>

              {selectedAlert.status === "resolved" && (
                <div className="info-banner success-banner" style={{ marginTop: 16 }}>
                  <ShieldCheck size={18} />
                  <span>
                    Resolved by{" "}
                    <strong>
                      {selectedAlert.resolver?.full_name || "Unknown"}
                    </strong>
                  </span>
                </div>
              )}
              {selectedAlert.status === "cancelled" && (
                <div className="info-banner error-banner" style={{ marginTop: 16 }}>
                  <X size={18} />
                  <span>
                    Cancelled by{" "}
                    <strong>
                      {selectedAlert.canceller?.full_name || "User"}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setSelectedAlert(null)}
              >
                Close
              </button>
              {selectedAlert.status !== "resolved" && selectedAlert.status !== "cancelled" && (
                <button
                  className="primary-button resolve-btn"
                  disabled={resolving}
                  onClick={() => resolveAlert(selectedAlert.id)}
                >
                  <CheckCircle2 size={18} />
                  {resolving ? "Resolving..." : "Mark as Resolved"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}