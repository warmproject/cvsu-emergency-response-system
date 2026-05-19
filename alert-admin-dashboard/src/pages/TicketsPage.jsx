import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase/supabaseClient";

import {
  MessageCircle,
  CheckCircle2,
  Clock3,
  X,
  Send,
  Circle,
  ShieldCheck,
  Search,
  Filter,
  AlertTriangle,
  Check,
  ChevronDown,
  Sparkles,
} from "lucide-react";

import "../styles/tickets.css";

function humanize(value = "") {
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTime(date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [messages, setMessages] = useState({});
  const [openChats, setOpenChats] = useState([]);
  const [replyInputs, setReplyInputs] = useState({});
  const [currentUser, setCurrentUser] = useState(null);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showResolvedMessages, setShowResolvedMessages] = useState(true);

  /* =========================
     LOAD USER
  ========================= */
  useEffect(() => {
    async function getUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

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
     LOAD TICKETS
  ========================= */
  useEffect(() => {
    async function loadTickets() {
      setLoading(true);

      const { data } = await supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false });

      setTickets(data || []);
      setLoading(false);
    }

    loadTickets();

    const channel = supabase
      .channel("tickets-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "support_tickets",
        },
        () => {
          loadTickets();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  /* =========================
     OPEN CHAT
  ========================= */
  async function openChat(ticket) {
    const exists = openChats.find((t) => t.id === ticket.id);

    if (exists) return;

    let updatedTicket = ticket;

    if (ticket.status === "open") {
      const { data } = await supabase
        .from("support_tickets")
        .update({
          status: "in_progress",
        })
        .eq("id", ticket.id)
        .select()
        .single();

      if (data) {
        updatedTicket = data;

        setTickets((prev) =>
          prev.map((t) => (t.id === ticket.id ? data : t))
        );
      }
    }

    let newChats = [...openChats, updatedTicket];

    if (newChats.length > 3) {
      newChats.shift();
    }

    setOpenChats(newChats);

    loadMessages(updatedTicket.id);
  }

  /* =========================
     CLOSE CHAT
  ========================= */
  function closeChat(ticketId) {
    setOpenChats((prev) => prev.filter((c) => c.id !== ticketId));
  }

  /* =========================
     LOAD MESSAGES
  ========================= */
  async function loadMessages(ticketId) {
    const { data } = await supabase
      .from("messages")
      .select(`
        *,
        profiles:sender_id (
          full_name
        )
      `)
      .eq("report_id", ticketId)
      .order("created_at", { ascending: true });

    setMessages((prev) => ({
      ...prev,
      [ticketId]: data || [],
    }));
  }

  /* =========================
     SEND MESSAGE
  ========================= */
  async function sendMessage(ticketId) {
    const text = replyInputs[ticketId]?.trim();

    if (!text || !currentUser) return;

    await supabase.from("messages").insert({
      sender_id: currentUser.id,
      report_id: ticketId,
      content: text,
    });

    setReplyInputs((prev) => ({
      ...prev,
      [ticketId]: "",
    }));

    loadMessages(ticketId);
  }

  /* =========================
     RESOLVE TICKET
  ========================= */
  async function resolveTicket(ticketId) {
    const ticket = tickets.find((t) => t.id === ticketId);

    if (!ticket) return;

    await supabase
      .from("support_tickets")
      .update({
        status: "resolved",
      })
      .eq("id", ticketId);

    if (currentUser) {
      await supabase.from("messages").insert({
        sender_id: currentUser.id,
        report_id: ticketId,
        content:
          "Your support request has been successfully resolved. You may dismiss this message anytime.",
        is_resolved: true,
      });
    }

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: "resolved",
            }
          : t
      )
    );

    loadMessages(ticketId);
  }

  /* =========================
     FILTERED TICKETS
  ========================= */
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const matchesSearch =
        ticket.email?.toLowerCase().includes(search.toLowerCase()) ||
        ticket.issue_type
          ?.toLowerCase()
          .includes(search.toLowerCase()) ||
        ticket.description
          ?.toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all"
          ? true
          : ticket.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tickets, search, statusFilter]);

  /* =========================
     STATS
  ========================= */
  const stats = useMemo(() => {
    return {
      total: tickets.length,
      open: tickets.filter((t) => t.status === "open").length,
      progress: tickets.filter((t) => t.status === "in_progress").length,
      resolved: tickets.filter((t) => t.status === "resolved").length,
    };
  }, [tickets]);

  return (
    <div className="tickets-page">
      {/* ================= HERO ================= */}
      <section className="tickets-hero">
        <div className="tickets-hero-copy">
          <div className="tickets-kicker">
            <Sparkles size={15} />
            <span>Advanced Technical Support Center</span>
          </div>

          <h1>Support Ticket Operations Dashboard</h1>

          <p>
            Monitor user concerns, respond in real-time, track
            ticket progress, and manage resolved support activity
            within one centralized communication hub.
          </p>
        </div>

        <div className="tickets-hero-card">
          <strong>{stats.total}</strong>
          <span>Total Tickets</span>

          <div className="hero-mini-stats">
            <div>
              <small>Open</small>
              <b>{stats.open}</b>
            </div>

            <div>
              <small>Resolved</small>
              <b>{stats.resolved}</b>
            </div>
          </div>
        </div>
      </section>

      {/* ================= STATS ================= */}
      <section className="ticket-stats">
        <div className="ticket-stat-card red">
          <AlertTriangle size={20} />

          <div>
            <strong>{stats.open}</strong>
            <span>Open Tickets</span>
          </div>
        </div>

        <div className="ticket-stat-card purple">
          <Clock3 size={20} />

          <div>
            <strong>{stats.progress}</strong>
            <span>In Progress</span>
          </div>
        </div>

        <div className="ticket-stat-card green">
          <ShieldCheck size={20} />

          <div>
            <strong>{stats.resolved}</strong>
            <span>Resolved Tickets</span>
          </div>
        </div>
      </section>

      {/* ================= PANEL ================= */}
      <section className="tickets-panel">
        <div className="tickets-panel-header">
          <div>
            <h3>All Support Tickets</h3>

            <p>
              Search, filter, and manage technical support
              requests in real-time.
            </p>
          </div>

          <div className="ticket-controls">
            {/* SEARCH */}
            <div className="search-box">
              <Search size={16} />

              <input
                type="text"
                placeholder="Search tickets..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* FILTER */}
            <div className="filter-box">
              <Filter size={16} />

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="all">All Status</option>
                <option value="open">Open</option>
                <option value="in_progress">
                  In Progress
                </option>
                <option value="resolved">
                  Resolved
                </option>
              </select>

              <ChevronDown size={16} />
            </div>
          </div>
        </div>

        {loading && (
          <div className="ticket-empty">
            Loading support tickets...
          </div>
        )}

        {!loading && filteredTickets.length === 0 && (
          <div className="ticket-empty">
            No support tickets found.
          </div>
        )}

        <div className="ticket-list">
          {filteredTickets.map((ticket) => (
            <div
              key={ticket.id}
              className="ticket-item"
              onClick={() => openChat(ticket)}
            >
              <div className="ticket-item-left">
                <div
                  className={`ticket-status-dot ${ticket.status}`}
                />

                <div className="ticket-main-copy">
                  <strong>
                    {humanize(ticket.issue_type)}
                  </strong>

                  <p>{ticket.email}</p>

                  <small>
                    {formatTime(ticket.created_at)}
                  </small>
                </div>
              </div>

              <div className="ticket-item-center">
                <span className="ticket-description">
                  {ticket.description || "No description"}
                </span>
              </div>

              <div className="ticket-item-right">
                <span
                  className={`ticket-pill ${ticket.status}`}
                >
                  {humanize(ticket.status)}
                </span>

                {ticket.status !== "open" && (
                  <button
                    className={`resolve-button ${
                      ticket.status === "resolved"
                        ? "done"
                        : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();

                      if (ticket.status !== "resolved") {
                        resolveTicket(ticket.id);
                      }
                    }}
                  >
                    {ticket.status === "resolved" ? (
                      <Check size={18} />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================= FLOATING CHATS ================= */}
      <div className="floating-chat-container">
        {openChats.map((ticket, index) => (
          <div
            key={ticket.id}
            className="floating-chat"
            style={{
              right: `${index * 370 + 18}px`,
            }}
          >
            {/* HEADER */}
            <div className="chat-header">
              <div className="chat-user">
                <div className="chat-avatar">
                  <MessageCircle size={16} />
                </div>

                <div>
                  <strong>{ticket.email}</strong>

                  <span>
                    {humanize(ticket.issue_type)}
                  </span>
                </div>
              </div>

              <button
                className="chat-close"
                onClick={() => closeChat(ticket.id)}
              >
                <X size={18} />
              </button>
            </div>

            {/* BODY */}
            <div className="chat-body">
              {(messages[ticket.id] || [])
                .filter((msg) =>
                  showResolvedMessages
                    ? true
                    : !msg.is_resolved
                )
                .map((msg) => (
                  <div
                    key={msg.id}
                    className={`chat-message ${
                      msg.sender_id === currentUser?.id
                        ? "mine"
                        : ""
                    }`}
                  >
                    <div
                      className={`chat-bubble ${
                        msg.is_resolved
                          ? "resolved-message"
                          : ""
                      }`}
                    >
                      <div className="bubble-top">
                        <strong>
                          {msg.profiles?.full_name ||
                            "System"}
                        </strong>

                        {msg.is_resolved && (
                          <span className="auto-pill">
                            Automated
                          </span>
                        )}
                      </div>

                      <p>{msg.content}</p>

                      <small>
                        {formatTime(msg.created_at)}
                      </small>

                      {msg.is_resolved && (
                        <button
                          className="dismiss-button"
                          onClick={async () => {
                            await supabase
                              .from("messages")
                              .delete()
                              .eq("id", msg.id);

                            loadMessages(ticket.id);
                          }}
                        >
                          Dismiss Notification
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>

            {/* FOOTER */}
            <div className="chat-footer">
              <label className="resolved-toggle">
                <input
                  type="checkbox"
                  checked={showResolvedMessages}
                  onChange={() =>
                    setShowResolvedMessages(
                      !showResolvedMessages
                    )
                  }
                />

                <span>Show resolved messages</span>
              </label>

              <div className="chat-input-wrap">
                <input
                  type="text"
                  placeholder="Type a reply..."
                  value={replyInputs[ticket.id] || ""}
                  onChange={(e) =>
                    setReplyInputs((prev) => ({
                      ...prev,
                      [ticket.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      sendMessage(ticket.id);
                    }
                  }}
                />

                <button
                  onClick={() =>
                    sendMessage(ticket.id)
                  }
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}