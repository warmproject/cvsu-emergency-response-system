// src/pages/ReportsPage.jsx

import { useEffect, useMemo, useState } from "react";

import {
  FileText,
  Search,
  Clock3,
  CheckCircle2,
  Filter,
  CalendarDays,
  User2,
  X,
  Send,
  AlertCircle,
  Loader2,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { supabase } from "../supabase/supabaseClient";

import "../styles/reports.css";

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

function truncate(text = "", max = 120) {
  if (!text) return "No description available.";
  if (text.length <= max) return text;
  return text.slice(0, max) + "...";
}

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [filteredReports, setFilteredReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState("all");

  // Chat layout states
  const [activeChats, setActiveChats] = useState([]);
  const [adminReplies, setAdminReplies] = useState({});
  const [chatInputs, setChatInputs] = useState({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Confirmation Modal
  const [reportToResolve, setReportToResolve] = useState(null);

  /* =========================
      LOAD REPORTS
  ========================= */
  useEffect(() => {
    async function loadReports() {
      setLoading(true);

      const { data, error } = await supabase
        .from("reports")
        .select(`
          *,
          profile:user_id (
            full_name,
            email,
            student_number,
            department
          )
        `)
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
      }

      setReports(data || []);
      setLoading(false);
    }

    loadReports();

    /* =========================
        REALTIME SUBSCRIPTIONS
    ========================= */
    const reportsChannel = supabase
      .channel("reports-live-channel")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reports",
        },
        async () => {
          const { data } = await supabase
            .from("reports")
            .select(`
              *,
              profile:user_id (
                full_name,
                email,
                student_number,
                department
              )
            `)
            .order("created_at", { ascending: false });

          setReports(data || []);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(reportsChannel);
    };
  }, []);

  /* =========================
      FILTER & SORT REPORTS
  ========================= */
  useEffect(() => {
    let temp = [...reports];

    // STATUS FILTER
    if (statusFilter !== "all") {
      temp = temp.filter((r) => r.status === statusFilter);
    }

    // DATE FILTER
    if (dateRange !== "all") {
      const now = new Date();
      let cutoff = new Date();

      if (dateRange === "30days") {
        cutoff.setDate(now.getDate() - 30);
      }

      if (dateRange === "6months") {
        cutoff.setMonth(now.getMonth() - 6);
      }

      if (dateRange === "1year") {
        cutoff.setFullYear(now.getFullYear() - 1);
      }

      temp = temp.filter((r) => new Date(r.created_at) >= cutoff);
    }

    // SEARCH
    if (search.trim()) {
      const query = search.toLowerCase();

      temp = temp.filter(
        (r) =>
          r.title?.toLowerCase().includes(query) ||
          r.description?.toLowerCase().includes(query) ||
          r.category?.toLowerCase().includes(query) ||
          r.profile?.full_name?.toLowerCase().includes(query)
      );
    }

    // PRIORITY SORT
    const statusPriority = {
      open: 1,
      in_progress: 2,
      resolved: 3,
      cancelled: 4,
    };

    temp.sort((a, b) => {
      if (statusPriority[a.status] !== statusPriority[b.status]) {
        return statusPriority[a.status] - statusPriority[b.status];
      }

      return new Date(b.created_at) - new Date(a.created_at);
    });

    setFilteredReports(temp);

    // Clamp page safely
    const maxPage = Math.ceil(temp.length / itemsPerPage) || 1;

    if (currentPage > maxPage) {
      setCurrentPage(maxPage);
    }
  }, [reports, search, statusFilter, dateRange]);

  /* =========================
      ANALYTICS COUNTS
  ========================= */
  const analytics = useMemo(() => {
    return {
      open: reports.filter((r) => r.status === "open").length,
      in_progress: reports.filter((r) => r.status === "in_progress").length,
      resolved: reports.filter((r) => r.status === "resolved").length,
    };
  }, [reports]);

  /* =========================
      PAGINATION
  ========================= */
  const totalPages = useMemo(() => {
    return Math.ceil(filteredReports.length / itemsPerPage) || 1;
  }, [filteredReports]);

  const paginatedReports = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredReports.slice(start, start + itemsPerPage);
  }, [filteredReports, currentPage]);

  /* =========================
      CHAT OPEN
  ========================= */
  async function handleOpenChat(item) {
    // Automatically switch to in_progress
    if (item.status === "open") {
      await supabase
        .from("reports")
        .update({ status: "in_progress" })
        .eq("id", item.id);

      item.status = "in_progress";
    }

    setActiveChats((prev) => {
      if (prev.some((c) => c.id === item.id)) return prev;

      if (prev.length >= 2) {
        return [prev[1], item];
      }

      return [...prev, item];
    });
  }

  function handleCloseChat(reportId) {
    setActiveChats((prev) => prev.filter((c) => c.id !== reportId));
  }

  function handleSendReply(reportId) {
    const messageText = chatInputs[reportId];

    if (!messageText || !messageText.trim()) return;

    const newReply = {
      id: crypto.randomUUID(),
      text: messageText.trim(),
      sender: "admin",
      timestamp: new Date(),
    };

    setAdminReplies((prev) => ({
      ...prev,
      [reportId]: [...(prev[reportId] || []), newReply],
    }));

    setChatInputs((prev) => ({
      ...prev,
      [reportId]: "",
    }));
  }

  /* =========================
      RESOLVE ACTION
  ========================= */
  async function handleConfirmResolve() {
    if (!reportToResolve) return;

    const { error } = await supabase
      .from("reports")
      .update({ status: "resolved" })
      .eq("id", reportToResolve.id);

    if (error) {
      console.error(error);
    } else {
      handleCloseChat(reportToResolve.id);
      setReportToResolve(null);
    }
  }

  return (
    <div className="reports-page">

      {/* =========================
          ANALYTICS BAR
      ========================= */}
      <section className="reports-analytics-grid">
        <div className="analytics-card analytics-open">
          <div className="analytics-icon">
            <AlertCircle size={18} />
          </div>

          <div>
            <span className="analytics-label">Open</span>
            <strong>{analytics.open}</strong>
          </div>
        </div>

        <div className="analytics-card analytics-progress">
          <div className="analytics-icon">
            <Loader2 size={18} />
          </div>

          <div>
            <span className="analytics-label">In Progress</span>
            <strong>{analytics.in_progress}</strong>
          </div>
        </div>

        <div className="analytics-card analytics-resolved">
          <div className="analytics-icon">
            <BadgeCheck size={18} />
          </div>

          <div>
            <span className="analytics-label">Resolved</span>
            <strong>{analytics.resolved}</strong>
          </div>
        </div>
      </section>

      {/* =========================
          TOOLBAR FILTERS
      ========================= */}
      <section className="reports-toolbar">
        <div className="search-box">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="toolbar-actions">
          <div className="select-wrap">
            <Filter size={16} />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="select-wrap">
            <CalendarDays size={16} />

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            >
              <option value="all">All Time</option>
              <option value="30days">Last 30 Days</option>
              <option value="6months">Last 6 Months</option>
              <option value="1year">Last 1 Year</option>
            </select>
          </div>
        </div>
      </section>

      {/* =========================
          REPORTS PANEL
      ========================= */}
      <section className="reports-list-panel">
        <div className="panel-header">
          <div>
            <h3>Inbox Conversations</h3>
          </div>

          {totalPages > 1 && (
            <div className="top-pagination-controls">
              <button
                className="pagination-icon-btn"
                disabled={currentPage === 1}
                onClick={() =>
                  setCurrentPage((p) => Math.max(p - 1, 1))
                }
              >
                <ChevronLeft size={16} />
              </button>

              <span className="pagination-mini-indicator">
                {currentPage} / {totalPages}
              </span>

              <button
                className="pagination-icon-btn"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(p + 1, totalPages))
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="reports-loading">
            Loading conversations...
          </div>
        ) : (
          <div className="reports-list">
            {paginatedReports.length === 0 && (
              <div className="empty-state">
                No conversations found.
              </div>
            )}

            {paginatedReports.map((item) => (
              <div
                key={item.id}
                className={`report-card messenger-item ${
                  activeChats.some((c) => c.id === item.id)
                    ? "active-chat-row"
                    : ""
                }`}
                onClick={() => handleOpenChat(item)}
              >
                <div className="report-top">
                  <div>
                    <strong className="chat-title-text">
                      {item.title}
                    </strong>

                    <p>{truncate(item.description)}</p>
                  </div>

                  <div
                    className="item-right-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className={`report-status status-${item.status}`}>
                      {humanize(item.status)}
                    </span>

                    {item.status !== "resolved" &&
                      item.status !== "cancelled" && (
                        <button
                          className="mark-resolved-btn"
                          onClick={() => setReportToResolve(item)}
                          title="Mark as Resolved"
                        >
                          <CheckCircle2 size={15} />
                          Resolve
                        </button>
                      )}
                  </div>
                </div>

                <div className="report-meta">
                  <span>
                    <FileText size={14} />
                    {humanize(item.category)}
                  </span>

                  <span>
                    <User2 size={14} />
                    {item.profile?.full_name || "Unknown User"}
                  </span>

                  <span>
                    <Clock3 size={14} />
                    {formatDate(item.created_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================
          CHAT WINDOWS
      ========================= */}
      <div className="messenger-dock-container">
        {activeChats.map((chat) => (
          <div key={chat.id} className="chat-box-window">

            <div className="chat-box-header">
              <div className="chat-header-info">
                <div
                  className={`status-indicator indicator-${chat.status}`}
                />

                <h4>{chat.title || "Issue Ticket"}</h4>
              </div>

              <button
                className="chat-close-x"
                onClick={() => handleCloseChat(chat.id)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="chat-box-body">

              <div className="chat-ticket-context">
                <span className="context-label">
                  Context Information
                </span>

                <p>
                  <strong>Category:</strong>{" "}
                  {humanize(chat.category)}
                </p>

                <p>
                  <strong>Created:</strong>{" "}
                  {formatDate(chat.created_at)}
                </p>
              </div>

              <div className="chat-msg-bubble user-bubble">
                <span className="sender-badge">
                  {chat.profile?.full_name || "User"}
                </span>

                <p className="bubble-text">
                  {chat.description ||
                    "No description provided."}
                </p>

                {chat.attachment_urls &&
                  chat.attachment_urls.map((url, index) => (
                    <img
                      key={index}
                      src={url}
                      alt={`Attachment visual context ${index + 1}`}
                      className="chat-attached-image"
                    />
                  ))}
              </div>

              {(adminReplies[chat.id] || []).map((reply) => (
                <div
                  key={reply.id}
                  className="chat-msg-bubble admin-bubble"
                >
                  <span className="sender-badge">
                    You (Admin)
                  </span>

                  <p className="bubble-text">{reply.text}</p>
                </div>
              ))}
            </div>

            <div className="chat-box-footer">
              <input
                type="text"
                placeholder="Type an admin reply..."
                value={chatInputs[chat.id] || ""}
                onChange={(e) =>
                  setChatInputs((prev) => ({
                    ...prev,
                    [chat.id]: e.target.value,
                  }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSendReply(chat.id);
                  }
                }}
              />

              <button
                className="chat-send-btn"
                onClick={() => handleSendReply(chat.id)}
              >
                <Send size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* =========================
          MODAL
      ========================= */}
      {reportToResolve && (
        <div
          className="modal-overlay"
          onClick={() => setReportToResolve(null)}
        >
          <div
            className="report-modal confirmation-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Confirm Resolution</h2>
            </div>

            <p className="confirmation-prompt-text">
              Are you sure you want to mark{" "}
              <strong>"{reportToResolve.title}"</strong>{" "}
              as resolved?
            </p>

            <div className="confirmation-actions">
              <button
                className="modal-secondary-btn"
                onClick={() => setReportToResolve(null)}
              >
                Cancel
              </button>

              <button
                className="modal-danger-btn"
                onClick={handleConfirmResolve}
              >
                Yes, Resolve Issue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}