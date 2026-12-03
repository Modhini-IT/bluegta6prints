"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Users,
  Calendar,
  CheckCircle2,
  Award,
  Mail,
  Search,
  Download,
  QrCode,
  Loader2,
  LogOut,
  RefreshCw,
  Plus,
  AlertTriangle,
  ExternalLink,
  Layers,
  ScanSearch,
  X,
} from "lucide-react";
import ProblemStatementsManager from "@/components/admin/ProblemStatementsManager";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface StatsData {
  events?: { total: number; upcoming: number };
  registrations?: { total: number; active: number };
  attendance?: { total: number };
  certificates?: { valid: number; revoked: number };
  emails?: {
    sent: number;
    pending: number;
    failed: number;
    quota?: {
      sentToday: number;
      limit: number;
      remainingToday: number;
    };
  };
}

interface EventItem {
  id: string;
  title: string;
  slug: string;
  number: string;
  category: string;
  description: string;
  eventDate: string;
  venue: string;
  capacity: number | null;
  registrationCount?: number;
  status: string;
  isPublished: boolean;
}

interface RegistrationItem {
  id: string;
  fullName: string;
  email: string;
  eventTitle: string;
  status: string;
  checkInCode: string;
  attendedAt?: string | null;
  certificateNumber?: string | null;
  certificateStatus?: string | null;
  answers?: Record<string, unknown>;
}

interface EmailJobItem {
  id: string;
  recipient: string;
  subject: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  sentAt?: string | null;
  nextRetryAt?: string | null;
}

function AdminDashboardContent() {
  const searchParams = useSearchParams();
  const [auth, setAuth] = useState<{ checked: boolean; user: AdminUser | null }>({
    checked: false,
    user: null,
  });

  // Login form states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // First-run administrator bootstrap state
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [bootstrapToken, setBootstrapToken] = useState("");
  const [bootstrapName, setBootstrapName] = useState("");
  const [bootstrapEmail, setBootstrapEmail] = useState("");
  const [bootstrapPassword, setBootstrapPassword] = useState("");
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [bootstrapSuccess, setBootstrapSuccess] = useState<string | null>(null);

  // Dashboard states
  const [activeTab, setActiveTab] = useState<
    "overview" | "events" | "registrations" | "attendance" | "certificates" | "email" | "problem-statements"
  >("overview");
  const [stats, setStats] = useState<StatsData | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);

  // Event creation state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEventLoading, setNewEventLoading] = useState(false);
  const [newEventForm, setNewEventForm] = useState({
    title: "",
    slug: "",
    number: "03",
    description: "",
    detailedDescription: "",
    category: "Technical Workshop",
    status: "coming",
    venue: "SVCE Campus",
    academicYear: "2026-27",
    eventDate: "",
    capacity: 150,
  });

  // Registrations table states
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Check-in state
  const [checkInInput, setCheckInInput] = useState("");
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [checkInResult, setCheckInResult] = useState<{
    success: boolean;
    error?: string;
    alreadyCheckedIn?: boolean;
    participantName?: string;
    registrationId?: string;
  } | null>(null);

  // Email queue states
  const [emailJobs, setEmailJobs] = useState<EmailJobItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);

  // In-app notifications
  const [notification, setNotification] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Revocation modal state
  const [revocationModal, setRevocationModal] = useState<{
    certificateNumber: string;
    recipientName?: string;
    reason: string;
    loading: boolean;
  } | null>(null);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmText?: string;
    isDestructive?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 5000);
  };

  const handleTabSwitch = (
    tab: "overview" | "events" | "registrations" | "attendance" | "certificates" | "email" | "problem-statements"
  ) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };

  // Sync active tab reactively from URL query param
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (
      tabParam &&
      ["overview", "events", "registrations", "attendance", "certificates", "email", "problem-statements"].includes(tabParam)
    ) {
      setActiveTab(tabParam as any);
    }
  }, [searchParams]);

  // Modal dismissal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmModal) setConfirmModal(null);
        if (revocationModal) setRevocationModal(null);
        if (showCreateModal) setShowCreateModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmModal, revocationModal, showCreateModal]);

  // Check authentication and bootstrap readiness on mount
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setAuth({ checked: true, user: data.user });
        } else {
          setAuth({ checked: true, user: null });
          fetch("/api/admin/bootstrap")
            .then((r) => r.json())
            .then((bData) => {
              if (bData && bData.isBootstrapped === false) {
                setBootstrapRequired(true);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => setAuth({ checked: true, user: null }));
  }, []);

  // Fetch stats and events when logged in
  useEffect(() => {
    if (!auth.user) return;

    fetch("/api/admin/stats")
      .then((res) => res.json())
      .then((data) => setStats(data))
      .catch(console.error);

    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => setEvents(data.events || []))
      .catch(console.error);
  }, [auth.user]);

  // Fetch registrations when on registrations tab
  const loadRegistrations = useCallback(() => {
    setRegLoading(true);
    const url = `/api/admin/registrations?eventId=${selectedEventId}&status=${selectedStatus}&q=${encodeURIComponent(searchQuery)}`;
    fetch(url)
      .then((res) => res.json())
      .then((data) => setRegistrations(data.registrations || []))
      .catch(console.error)
      .finally(() => setRegLoading(false));
  }, [selectedEventId, selectedStatus, searchQuery]);

  useEffect(() => {
    if (auth.user && (activeTab === "registrations" || activeTab === "certificates")) {
      loadRegistrations();
    }
  }, [auth.user, activeTab, loadRegistrations]);

  // Fetch email queue when on email tab
  const loadEmailQueue = useCallback(() => {
    setQueueLoading(true);
    fetch("/api/admin/email-queue")
      .then((res) => res.json())
      .then((data) => setEmailJobs(data.jobs || []))
      .catch(console.error)
      .finally(() => setQueueLoading(false));
  }, []);

  useEffect(() => {
    if (auth.user && activeTab === "email") {
      loadEmailQueue();
    }
  }, [auth.user, activeTab, loadEmailQueue]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Login authentication failed.");
        return;
      }

      window.location.assign("/admin");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Network error during authentication.";
      setLoginError(message);
    } finally {
      setLoginLoading(false);
    }
  };

  // Handle First-Run Administrator Bootstrap
  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setBootstrapLoading(true);
    setBootstrapError(null);
    setBootstrapSuccess(null);

    try {
      const res = await fetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bootstrapToken: bootstrapToken.trim(),
          email: bootstrapEmail.trim(),
          password: bootstrapPassword,
          name: bootstrapName.trim() || "Lead Administrator",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBootstrapError(data.error || "Bootstrap initialization failed.");
        return;
      }

      setBootstrapSuccess("Superadmin account successfully initialized! Please log in below.");
      setBootstrapRequired(false);
      setLoginEmail(bootstrapEmail.trim());
      setLoginPassword("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to bootstrap administrator.";
      setBootstrapError(message);
    } finally {
      setBootstrapLoading(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuth({ checked: true, user: null });
  };

  // Handle Quick Check-in
  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInInput.trim()) return;

    setCheckInLoading(true);
    setCheckInResult(null);

    try {
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: checkInInput.trim(), method: "manual" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCheckInResult({
          success: false,
          error: data.error,
          alreadyCheckedIn: data.alreadyCheckedIn,
          participantName: data.participantName,
        });
      } else {
        setCheckInResult({
          success: true,
          participantName: data.participantName,
          registrationId: data.registrationId,
        });
        setCheckInInput("");
        fetch("/api/admin/stats").then((r) => r.json()).then(setStats);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Network error recording attendance.";
      setCheckInResult({ success: false, error: message });
    } finally {
      setCheckInLoading(false);
    }
  };

  // Issue Certificate
  const handleIssueCertificate = async (registrationId: string) => {
    try {
      const res = await fetch("/api/admin/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationId }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Certificate issued: ${data.certificateNumber}`, "success");
        loadRegistrations();
      } else {
        showToast(`Error: ${data.error}`, "error");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to issue certificate.";
      showToast(message, "error");
    }
  };

  // Reissue Certificate
  const handleReissueCertificate = (registrationId: string) => {
    setConfirmModal({
      title: "Reissue Certificate",
      message: "Are you sure you want to reissue a valid certificate for this participant?",
      confirmText: "Reissue Certificate",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/admin/certificates/issue", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ registrationId }),
          });
          const data = await res.json();
          if (res.ok) {
            showToast(`Certificate successfully reissued: ${data.certificateNumber}`, "success");
            loadRegistrations();
          } else {
            showToast(`Error: ${data.error}`, "error");
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to reissue certificate.";
          showToast(message, "error");
        }
      },
    });
  };

  // Open Revoke Certificate Modal
  const handleOpenRevokeModal = (certificateNumber: string, recipientName?: string) => {
    setRevocationModal({
      certificateNumber,
      recipientName,
      reason: "",
      loading: false,
    });
  };

  const handleConfirmRevoke = async () => {
    if (!revocationModal || !revocationModal.reason.trim()) return;
    setRevocationModal((prev) => (prev ? { ...prev, loading: true } : null));

    try {
      const res = await fetch("/api/admin/certificates/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateNumber: revocationModal.certificateNumber,
          reason: revocationModal.reason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Certificate ${revocationModal.certificateNumber} revoked successfully.`, "success");
        setRevocationModal(null);
        loadRegistrations();
      } else {
        showToast(`Error: ${data.error}`, "error");
        setRevocationModal((prev) => (prev ? { ...prev, loading: false } : null));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to revoke certificate.";
      showToast(message, "error");
      setRevocationModal((prev) => (prev ? { ...prev, loading: false } : null));
    }
  };

  // Event Management Handlers
  const loadEvents = () => {
    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => setEvents(data.events || []))
      .catch(console.error);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewEventLoading(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEventForm),
      });
      const data = await res.json();
      if (res.ok) {
        showToast("Event created successfully!", "success");
        setShowCreateModal(false);
        setNewEventForm({
          title: "",
          slug: "",
          number: "03",
          description: "",
          detailedDescription: "",
          category: "Technical Workshop",
          status: "coming",
          venue: "SVCE Campus",
          academicYear: "2026-27",
          eventDate: "",
          capacity: 150,
        });
        loadEvents();
      } else {
        showToast(`Failed to create event: ${data.error}`, "error");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error creating event.";
      showToast(message, "error");
    } finally {
      setNewEventLoading(false);
    }
  };

  const handleTogglePublish = async (evt: EventItem) => {
    try {
      const res = await fetch(`/api/events/${evt.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...evt,
          isPublished: !evt.isPublished,
        }),
      });
      if (res.ok) {
        loadEvents();
        showToast(`Event publication status updated.`, "info");
      } else {
        showToast("Failed to update publication status.", "error");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Network error updating event.";
      showToast(message, "error");
    }
  };

  const handleArchiveEvent = (evt: EventItem) => {
    setConfirmModal({
      title: "Archive Event",
      message: `Are you sure you want to archive "${evt.title}"? It will no longer appear on public registration rosters.`,
      confirmText: "Archive Event",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/events/${evt.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...evt,
              status: "archived",
            }),
          });
          if (res.ok) {
            loadEvents();
            showToast("Event archived successfully.", "info");
          } else {
            showToast("Failed to archive event.", "error");
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Network error archiving event.";
          showToast(message, "error");
        }
      },
    });
  };

  // Flush / Process Email Queue
  const handleFlushEmailQueue = async () => {
    try {
      const res = await fetch("/api/admin/email-queue", { method: "POST" });
      const data = await res.json();
      showToast(`Queue Processed: ${data.sent} sent, ${data.failed} failed.`, "success");
      loadEmailQueue();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to process queue.";
      showToast(message, "error");
    }
  };

  if (!auth.checked) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#111111]" />
        <span className="text-xs font-mono text-[#737373] mt-2 block">
          Verifying administrative authorization...
        </span>
      </div>
    );
  }

  // Not logged in -> Render Bootstrap or Login View
  if (!auth.user) {
    if (bootstrapRequired) {
      return (
        <div className="py-12 max-w-md mx-auto space-y-6">
          <div className="text-center space-y-1">
            <span className="eyebrow">First-Run Security Setup</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight">
              Bootstrap Administrator
            </h1>
            <p className="text-xs text-[#737373]">
              No administrator account exists yet. Initialize superadmin credentials below. This form locks permanently once submitted.
            </p>
          </div>

          <div className="editorial-card p-6 sm:p-8 space-y-4">
            {bootstrapError && (
              <div className="border border-[#111111] bg-[#FAFAFA] p-3 text-xs text-[#111111] flex items-center gap-2 rounded-sm">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#111111]" />
                <span>{bootstrapError}</span>
              </div>
            )}

            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lead Administrator"
                  value={bootstrapName}
                  onChange={(e) => setBootstrapName(e.target.value)}
                  className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="admin@dsc-svce.in"
                  value={bootstrapEmail}
                  onChange={(e) => setBootstrapEmail(e.target.value)}
                  className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                  Strong Password (min. 10 chars)
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={bootstrapPassword}
                  onChange={(e) => setBootstrapPassword(e.target.value)}
                  className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                  Server Bootstrap Token
                </label>
                <input
                  type="password"
                  required
                  placeholder="ADMIN_BOOTSTRAP_TOKEN from .env"
                  value={bootstrapToken}
                  onChange={(e) => setBootstrapToken(e.target.value)}
                  className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
                <span className="text-[10px] text-[#737373] block font-mono">
                  Verify against the server-side ADMIN_BOOTSTRAP_TOKEN.
                </span>
              </div>

              <button
                type="submit"
                disabled={bootstrapLoading}
                className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 transition-colors rounded-sm"
              >
                {bootstrapLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Claim & Bootstrap Installation</span>
                )}
              </button>
            </form>
          </div>
        </div>
      );
    }

    return (
      <div className="py-12 max-w-md mx-auto space-y-6">
        <div className="text-center space-y-1">
          <span className="eyebrow">Administrative Boundary</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight">
            DSC Operations Portal
          </h1>
          <p className="text-xs text-[#737373]">
            Authorized access only for organizing leads and staff.
          </p>
        </div>

        <div className="editorial-card p-6 sm:p-8 space-y-4">
          {bootstrapSuccess && (
            <div className="border border-[#111111] bg-[#FAFAFA] p-3 text-xs text-[#111111] flex items-center gap-2 rounded-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#111111]" />
              <span>{bootstrapSuccess}</span>
            </div>
          )}

          {loginError && (
            <div className="border border-[#111111] bg-[#FAFAFA] p-3 text-xs text-[#111111] flex items-center gap-2 rounded-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#111111]" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                Staff Email
              </label>
              <input
                type="email"
                required
                placeholder="name@dsc-svce.in"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 transition-colors rounded-sm shadow-sm"
            >
              {loginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>Sign In to Dashboard</span>
              )}
            </button>
          </form>

          <div className="pt-2 text-[11px] text-[#737373] text-center font-mono">
            Zero-knowledge session authentication with scrypt encryption.
          </div>
        </div>
      </div>
    );
  }

  // Logged In -> Render Full Dashboard
  return (
    <div data-admin-ready="true" className="space-y-8 py-4 sm:py-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E5E5E5] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#111111] uppercase tracking-wider">
              Operations Control
            </span>
            <span className="tag-badge text-[10px] py-0.5">{auth.user.role}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight mt-0.5">
            Admin Dashboard
          </h1>
          <p className="text-xs text-[#737373]">
            Logged in as {auth.user.name} ({auth.user.email})
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111] transition-colors rounded-sm"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E5E5E5] pb-2 overflow-x-auto no-scrollbar sm:flex-wrap">
        {[
          { key: "overview", label: "Overview", icon: Calendar },
          { key: "events", label: "Events", icon: Layers },
          { key: "registrations", label: "Registrations", icon: Users },
          { key: "attendance", label: "Fast Check-in", icon: QrCode },
          { key: "certificates", label: "Certificates", icon: Award },
          { key: "email", label: "Email Outbox", icon: Mail },
          ...(auth.user.role === "superadmin" || auth.user.role === "admin"
            ? [{ key: "problem-statements", label: "Problem Statements", icon: ScanSearch }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleTabSwitch(tab.key as any)}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors ${
                isActive
                  ? "bg-[#111111] text-white"
                  : "text-[#737373] hover:text-[#111111] hover:bg-[#F5F5F5]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* In-app Notification Banner */}
      {notification && (
        <div
          className={`p-3.5 text-xs flex items-center justify-between border rounded-sm transition-all ${
            notification.type === "success"
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#111111] bg-[#FAFAFA] text-[#111111]"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" && <CheckCircle2 className="h-4 w-4 text-white" />}
            {notification.type === "error" && <AlertTriangle className="h-4 w-4 text-[#111111]" />}
            <span className="font-medium">{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="p-1 hover:opacity-75 transition-opacity"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {activeTab === "problem-statements" && (auth.user.role === "superadmin" || auth.user.role === "admin") && (
        <ProblemStatementsManager />
      )}

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        !stats ? (
          <div className="editorial-panel p-12 text-center text-xs font-mono text-[#737373] space-y-2">
            <Loader2 className="h-5 w-5 animate-spin mx-auto text-[#111111]" />
            <p>Loading operational ledger statistics...</p>
          </div>
        ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="editorial-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#737373] uppercase">Total Sprints</span>
              <div className="text-2xl font-bold text-[#111111]">{stats.events?.total || 0}</div>
              <span className="text-[11px] font-mono text-[#737373]">{stats.events?.upcoming || 0} active</span>
            </div>

            <div className="editorial-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#737373] uppercase">Registrations</span>
              <div className="text-2xl font-bold text-[#111111]">{stats.registrations?.total || 0}</div>
              <span className="text-[11px] font-mono text-[#737373]">{stats.registrations?.active || 0} confirmed</span>
            </div>

            <div className="editorial-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#737373] uppercase">Attended</span>
              <div className="text-2xl font-bold text-[#111111]">{stats.attendance?.total || 0}</div>
              <span className="text-[11px] font-mono text-[#737373]">Checked in</span>
            </div>

            <div className="editorial-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#737373] uppercase">Valid Certs</span>
              <div className="text-2xl font-bold text-[#111111]">{stats.certificates?.valid || 0}</div>
              <span className="text-[11px] font-mono text-[#737373]">{stats.certificates?.revoked || 0} revoked</span>
            </div>
          </div>

          {/* Quick Actions & Email Monitor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="editorial-card p-6 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#111111] font-mono">
                Event Day Shortcuts
              </h3>
              <p className="text-xs text-[#737373] leading-relaxed">
                Direct access to high-frequency actions during on-site events.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => handleTabSwitch("attendance")}
                  className="bg-[#111111] px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm"
                >
                  Open QR Check-in Terminal
                </button>
                <button
                  onClick={() => handleTabSwitch("registrations")}
                  className="border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:border-[#111111] transition-colors rounded-sm"
                >
                  Manage Registrations & Export
                </button>
              </div>
            </div>

            <div className="editorial-card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#111111] font-mono">
                  Email Outbox Status
                </h3>
                <span className="font-mono text-[10px] text-[#737373] border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 rounded-sm">
                  Brevo Relay Monitor
                </span>
              </div>
              <p className="text-xs text-[#737373]">
                Queue: {stats.emails?.sent || 0} delivered, {stats.emails?.pending || 0} queued, {stats.emails?.failed || 0} failed.
              </p>

              {stats.emails?.quota && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-[#737373]">Daily Outbox Quota:</span>
                    <span className="text-[#111111] font-semibold">
                      {stats.emails.quota.sentToday} / {stats.emails.quota.limit} sent ({stats.emails.quota.remainingToday} remaining)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E5E5E5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#111111] transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(3, (stats.emails.quota.sentToday / stats.emails.quota.limit) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  onClick={() => setActiveTab("email")}
                  className="border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111] transition-colors rounded-sm"
                >
                  Inspect Email Queue
                </button>
              </div>
            </div>
          </div>
        </div>
        )
      )}

      {/* Tab 2: Events Manager */}
      {activeTab === "events" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#111111]">Event Portfolio Management</h2>
              <p className="text-xs text-[#737373]">
                Configure, publish, and inspect DSC sprints and hackathons.
              </p>
            </div>

            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Create New Event</span>
            </button>
          </div>

          {/* Events Table */}
          <div className="border border-[#E5E5E5] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E5E5] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Event Code & Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Date & Venue</th>
                    <th className="px-4 py-3">Capacity & RSVP</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {events.map((evt) => (
                    <tr key={evt.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#111111] flex items-center gap-1.5">
                          <span>{evt.title}</span>
                          <span className="font-mono text-[11px] text-[#737373]">#{evt.number}</span>
                        </div>
                        <div className="font-mono text-[11px] text-[#737373]">{evt.slug}</div>
                      </td>
                      <td className="px-4 py-3 text-[#737373]">{evt.category}</td>
                      <td className="px-4 py-3">
                        <div className="text-[#111111] font-mono">{evt.eventDate}</div>
                        <div className="text-[11px] text-[#737373]">{evt.venue}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <span className="font-bold text-[#111111]">{evt.registrationCount || 0}</span>
                        <span className="text-[#737373]">
                          {" "}
                          / {evt.capacity ? `${evt.capacity} seats` : "Unlimited"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`tag-badge text-[10px] py-0.5 ${
                              evt.status === "coming" || evt.status === "ongoing"
                                ? "border-[#111111] bg-[#111111] text-white"
                                : evt.status === "completed"
                                ? "border-[#E5E5E5] bg-[#F5F5F5] text-[#111111]"
                                : "border-[#E5E5E5] text-[#737373]"
                            }`}
                          >
                            {evt.status}
                          </span>
                          {evt.isPublished ? (
                            <span className="tag-badge text-[10px] py-0.5 border-[#111111] bg-[#FAFAFA] text-[#111111] font-semibold">
                              Published
                            </span>
                          ) : (
                            <span className="tag-badge text-[10px] py-0.5 border-[#E5E5E5] bg-[#F5F5F5] text-[#737373]">
                              Draft
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5">
                        <a
                          href={`/events/${evt.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 border border-[#E5E5E5] bg-white px-2 py-1 text-[11px] font-semibold text-[#111111] hover:border-[#111111] rounded-sm"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Preview</span>
                        </a>
                        <button
                          onClick={() => handleTogglePublish(evt)}
                          className="border border-[#111111] bg-white px-2 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white rounded-sm transition-colors"
                        >
                          {evt.isPublished ? "Unpublish" : "Publish"}
                        </button>
                        {evt.status !== "archived" && (
                          <button
                            onClick={() => handleArchiveEvent(evt)}
                            className="border border-[#E5E5E5] bg-white px-2 py-1 text-[11px] font-semibold text-[#111111] hover:border-[#111111] rounded-sm"
                          >
                            Archive
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Create Event Modal */}
          {showCreateModal && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-modal-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            >
              <div className="border border-[#111111] bg-white p-6 sm:p-8 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto rounded-sm shadow-xl">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                  <h3 id="create-modal-title" className="text-base font-bold text-[#111111]">Create New DSC Event</h3>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="text-[#737373] hover:text-[#111111] p-1"
                    aria-label="Close dialog"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleCreateEvent} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                      Event Title
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="e.g. Cloud Sprint 2027"
                      value={newEventForm.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        const slug = title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/(^-|-$)/g, "");
                        setNewEventForm({ ...newEventForm, title, slug });
                      }}
                      className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                        URL Slug
                      </label>
                      <input
                        type="text"
                        required
                        value={newEventForm.slug}
                        onChange={(e) =>
                          setNewEventForm({ ...newEventForm, slug: e.target.value })
                        }
                        className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                        Edition Number
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="02"
                        value={newEventForm.number}
                        onChange={(e) =>
                          setNewEventForm({ ...newEventForm, number: e.target.value })
                        }
                        className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                      Category
                    </label>
                    <select
                      value={newEventForm.category}
                      onChange={(e) =>
                        setNewEventForm({ ...newEventForm, category: e.target.value })
                      }
                      className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                    >
                      <option value="Flagship hackathon">Flagship hackathon</option>
                      <option value="Workshop & Hackathon">Workshop & Hackathon</option>
                      <option value="Technical Workshop">Technical Workshop</option>
                      <option value="Algorithmic Sprint">Algorithmic Sprint</option>
                      <option value="Open Innovation">Open Innovation</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                      Brief Description
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={newEventForm.description}
                      onChange={(e) =>
                        setNewEventForm({ ...newEventForm, description: e.target.value })
                      }
                      className="w-full p-2.5 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                        Date
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="March 25, 2027"
                        value={newEventForm.eventDate}
                        onChange={(e) =>
                          setNewEventForm({ ...newEventForm, eventDate: e.target.value })
                        }
                        className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                        Capacity Limit
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={newEventForm.capacity}
                        onChange={(e) =>
                          setNewEventForm({
                            ...newEventForm,
                            capacity: parseInt(e.target.value, 10) || 100,
                          })
                        }
                        className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono font-semibold uppercase text-[#111111]">
                      Venue
                    </label>
                    <input
                      type="text"
                      required
                      value={newEventForm.venue}
                      onChange={(e) =>
                        setNewEventForm({ ...newEventForm, venue: e.target.value })
                      }
                      className="w-full h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E5E5E5]">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="border border-[#E5E5E5] px-3.5 py-1.5 text-xs font-semibold text-[#737373] hover:text-[#111111] rounded-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={newEventLoading}
                      className="bg-[#111111] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 rounded-sm"
                    >
                      {newEventLoading ? "Creating..." : "Save Event"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Registrations */}
      {activeTab === "registrations" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
              >
                <option value="all">All Events</option>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-9 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
              >
                <option value="all">All Statuses</option>
                <option value="registered">Registered</option>
                <option value="attended">Attended</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <div className="relative">
                <input
                  type="text"
                  placeholder="Search name, email, ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 px-3 pl-8 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
                <Search className="h-3.5 w-3.5 text-[#737373] absolute left-2.5 top-2.5" />
              </div>
            </div>

            {/* Export Button */}
            <a
              href={`/api/admin/registrations/export?eventId=${selectedEventId}&status=${selectedStatus}`}
              className="inline-flex items-center justify-center gap-1.5 border border-[#111111] bg-white px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white transition-colors rounded-sm"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV (Sanitized)</span>
            </a>
          </div>

          {/* Table */}
          <div className="border border-[#E5E5E5] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E5E5] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Registration ID</th>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Check-in</th>
                    <th className="px-4 py-3">Certificate</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {regLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#737373]">
                        <Loader2 className="h-5 w-5 animate-spin mx-auto text-[#111111]" />
                      </td>
                    </tr>
                  ) : registrations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#737373] font-mono">
                        No registrations match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    registrations.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAFAFA] transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-[#111111]">
                          {r.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#111111]">{r.fullName}</div>
                          <div className="text-[11px] text-[#737373]">{r.email}</div>
                          {r.answers && Object.keys(r.answers).length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {Object.entries(r.answers).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="inline-block rounded-sm bg-[#F5F5F5] border border-[#E5E5E5] px-1.5 py-0.5 text-[9px] font-mono text-[#737373]"
                                >
                                  {k}: {String(v)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#737373]">{r.eventTitle}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`tag-badge text-[10px] py-0.5 ${
                              r.status === "attended"
                                ? "border-[#111111] bg-[#111111] text-white"
                                : "border-[#E5E5E5] bg-[#F5F5F5] text-[#111111]"
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {r.attendedAt ? (
                            <span className="text-[#111111] font-bold inline-flex items-center gap-1 font-mono">
                              <CheckCircle2 className="h-3 w-3 text-[#111111]" />
                              <span>Checked In</span>
                            </span>
                          ) : (
                            <span className="text-[#737373]">{r.checkInCode}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {r.certificateNumber ? (
                            <span className="text-[#111111] font-bold">{r.certificateNumber}</span>
                          ) : (
                            <span className="text-[#737373]">None</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {!r.certificateNumber && r.status === "attended" && (
                            <button
                              onClick={() => handleIssueCertificate(r.id)}
                              className="border border-[#111111] bg-[#111111] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#262626] rounded-sm transition-colors"
                            >
                              Issue Cert
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Attendance Check-in Terminal */}
      {activeTab === "attendance" && (
        <div className="space-y-6 max-w-xl mx-auto">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-bold text-[#111111]">Event Attendance Scanner</h2>
            <p className="text-xs text-[#737373]">
              Enter or scan the participant&apos;s QR check-in code or Registration ID.
            </p>
          </div>

          <div className="editorial-card p-6 sm:p-8 space-y-4">
            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                  Check-in Code or Registration ID
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. CHK-XXXXXX or BP27-XXXX-XXXX"
                  value={checkInInput}
                  onChange={(e) => setCheckInInput(e.target.value)}
                  className="w-full h-12 px-4 font-mono text-base text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
                />
              </div>

              <button
                type="submit"
                disabled={checkInLoading}
                className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 transition-colors rounded-sm"
              >
                {checkInLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Record Attendance</span>
                )}
              </button>
            </form>

            {checkInResult && (
              <div
                className={`p-4 text-xs rounded-sm border ${
                  checkInResult.success
                    ? "border-[#111111] bg-[#FAFAFA] text-[#111111]"
                    : "border-[#262626] bg-[#FAFAFA] text-[#111111]"
                }`}
              >
                {checkInResult.success ? (
                  <div className="space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-[#111111]" />
                      <span>Check-in Recorded Successfully</span>
                    </div>
                    <div>
                      Participant: <strong>{checkInResult.participantName}</strong>
                    </div>
                    <div className="font-mono text-[11px] text-[#737373]">ID: {checkInResult.registrationId}</div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" />
                    <span className="font-medium">{checkInResult.error}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Certificate Management */}
      {activeTab === "certificates" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#111111]">Issued Credentials Registry</h2>
              <p className="text-xs text-[#737373]">
                Verifiable tamper-proof certificates with embedded QR codes.
              </p>
            </div>

            {selectedEventId !== "all" && (
              <button
                onClick={() => {
                  setConfirmModal({
                    title: "Batch Issue Certificates",
                    message: "Generate and issue official verifiable certificates to all attended participants for this event who do not already have one?",
                    confirmText: "Generate Batch",
                    onConfirm: async () => {
                      try {
                        const res = await fetch("/api/admin/certificates/issue", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ eventId: selectedEventId, isBatch: true }),
                        });
                        const data = await res.json();
                        showToast(`Batch completed: ${data.issued} certificate(s) generated.`, "success");
                        loadRegistrations();
                      } catch (err: unknown) {
                        const message = err instanceof Error ? err.message : "Failed to run batch issue.";
                        showToast(message, "error");
                      }
                    },
                  });
                }}
                className="bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] rounded-sm"
              >
                Batch Issue for Attended Participants
              </button>
            )}
          </div>

          <div className="border border-[#E5E5E5] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E5E5] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Certificate ID</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {registrations.filter((r) => r.certificateNumber).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#737373] font-mono">
                        No certificates issued yet for the current filter.
                      </td>
                    </tr>
                  ) : (
                    registrations
                      .filter((r) => r.certificateNumber)
                      .map((r) => (
                        <tr key={r.certificateNumber} className="hover:bg-[#FAFAFA]">
                          <td className="px-4 py-3 font-mono font-bold text-[#111111]">
                            {r.certificateNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#111111]">{r.fullName}</div>
                            <div className="text-[11px] text-[#737373]">{r.email}</div>
                          </td>
                          <td className="px-4 py-3 text-[#737373]">{r.eventTitle}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`tag-badge text-[10px] py-0.5 ${
                                r.certificateStatus === "revoked"
                                  ? "border-[#737373] bg-[#F5F5F5] text-[#737373] line-through"
                                  : "border-[#111111] bg-[#111111] text-white"
                              }`}
                            >
                              {r.certificateStatus || "valid"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            <a
                              href={`/api/certificates/${r.certificateNumber}/download`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:border-[#111111] rounded-sm"
                            >
                              PDF
                            </a>
                            {r.certificateStatus !== "revoked" ? (
                              <button
                                onClick={() => handleOpenRevokeModal(r.certificateNumber!, r.fullName)}
                                className="border border-[#111111] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white rounded-sm transition-colors"
                              >
                                Revoke
                              </button>
                            ) : (
                              <button
                                onClick={() => handleReissueCertificate(r.id)}
                                className="border border-[#111111] bg-[#111111] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#262626] rounded-sm transition-colors"
                              >
                                Reissue
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Email Queue */}
      {activeTab === "email" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#111111]">Durable Email Outbox</h2>
              <p className="text-xs text-[#737373]">
                Brevo SMTP relay queue monitoring with retry scheduling and idempotency.
              </p>
            </div>

            <button
              onClick={handleFlushEmailQueue}
              className="inline-flex items-center gap-1.5 bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] rounded-sm"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Process Pending Queue</span>
            </button>
          </div>

          <div className="border border-[#E5E5E5] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E5E5] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Attempts</th>
                    <th className="px-4 py-3">Next Retry / Sent At</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {queueLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#737373]">
                        <Loader2 className="h-5 w-5 animate-spin mx-auto text-[#111111]" />
                      </td>
                    </tr>
                  ) : emailJobs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#737373] font-mono">
                        No email jobs in the queue.
                      </td>
                    </tr>
                  ) : (
                    emailJobs.map((j) => (
                      <tr key={j.id} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-3 font-semibold text-[#111111]">{j.recipient}</td>
                        <td className="px-4 py-3 text-[#737373] max-w-xs truncate">{j.subject}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`tag-badge text-[10px] py-0.5 ${
                              j.status === "sent"
                                ? "border-[#111111] bg-[#111111] text-white"
                                : j.status === "failed"
                                ? "border-[#111111] bg-[#FAFAFA] text-[#111111] font-bold"
                                : "border-[#E5E5E5] bg-[#FAFAFA] text-[#737373]"
                            }`}
                          >
                            {j.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#737373]">
                          {j.attempts} / {j.maxAttempts}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#737373]">
                          {j.status === "sent" ? j.sentAt : j.nextRetryAt}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {j.status === "failed" && (
                            <button
                              onClick={async () => {
                                await fetch("/api/admin/email-queue", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ jobId: j.id }),
                                });
                                loadEmailQueue();
                              }}
                              className="border border-[#111111] bg-white px-2 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white rounded-sm"
                            >
                              Retry
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Revocation Reason Modal */}
      {revocationModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revoke-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="border border-[#111111] bg-white p-6 max-w-md w-full space-y-4 rounded-sm shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <h3 id="revoke-modal-title" className="text-base font-bold text-[#111111]">Revoke Certificate</h3>
              <button
                onClick={() => setRevocationModal(null)}
                className="text-[#737373] hover:text-[#111111] p-1"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#737373] leading-relaxed">
              You are revoking certificate <strong className="font-mono text-[#111111]">{revocationModal.certificateNumber}</strong>{revocationModal.recipientName ? ` issued to ${revocationModal.recipientName}` : ""}. Once revoked, public verification pages will mark this credential as permanently void.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                Revocation Reason <span className="text-[#111111] font-bold">*</span>
              </label>
              <textarea
                required
                autoFocus
                rows={3}
                placeholder="e.g. Disqualified for code integrity violation / duplicate issue"
                value={revocationModal.reason}
                onChange={(e) => setRevocationModal({ ...revocationModal, reason: e.target.value })}
                className="w-full p-2.5 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => setRevocationModal(null)}
                className="border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAFAFA] rounded-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!revocationModal.reason.trim() || revocationModal.loading}
                onClick={handleConfirmRevoke}
                className="border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 rounded-sm transition-colors"
              >
                {revocationModal.loading ? "Revoking..." : "Confirm Revocation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="border border-[#111111] bg-white p-6 max-w-md w-full space-y-4 rounded-sm shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <h3 id="confirm-modal-title" className="text-base font-bold text-[#111111]">{confirmModal.title}</h3>
              <button
                onClick={() => setConfirmModal(null)}
                className="text-[#737373] hover:text-[#111111] p-1"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#737373] leading-relaxed">
              {confirmModal.message}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmModal(null)}
                className="border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAFAFA] rounded-sm focus-visible:ring-2 focus-visible:ring-[#111111]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await action();
                }}
                className="border border-[#111111] bg-[#111111] hover:bg-[#262626] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white rounded-sm transition-colors"
              >
                {confirmModal.confirmText || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Master Admin Operations Dashboard for the DSC Event Portfolio Platform.
 * Features first-run bootstrap gating, event lifecycle authoring, registration management,
 * QR attendance scanner terminal, verifiable certificate issuance/revocation, and durable email outbox controls.
 */
export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#111111]" />
          <span className="text-xs font-mono text-[#737373] mt-2 block">
            Loading administrative workspace...
          </span>
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
