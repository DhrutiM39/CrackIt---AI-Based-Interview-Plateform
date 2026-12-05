import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { C, withAlpha, Grad, Card, Pill } from "../shared/uiPrimitives";
import { Bell, Search,
  BellOff, CheckSquare, Loader2,
} from "lucide-react";

import { notificationsApi, type NotificationItem,
} from "../../lib/api";

function NotificationsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    notificationsApi
      .list({ limit: 50, offset: 0 })
      .then((data) => {
        setNotifications(data);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load notifications.");
      })
      .finally(() => setLoading(false));
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const markRead = async (id: number) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications(ns => ns.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to mark notification read.");
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.is_read);
    try {
      await Promise.all(unread.map(n => notificationsApi.markRead(n.id)));
      setNotifications(ns => ns.map(n => ({ ...n, is_read: true })));
      toast.success("All notifications marked as read.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to mark notifications read.";
      setError(msg);
      toast.error(msg);
    }
  };

  const types = [
    { id: "all", label: "All", count: notifications.length, color: C.purple },
    { id: "interview", label: "Interview", count: notifications.filter(n => n.notification_type === "interview").length, color: C.purple },
    { id: "ai", label: "AI Suggestions", count: notifications.filter(n => n.notification_type === "ai").length, color: C.cyan },
    { id: "progress", label: "Progress", count: notifications.filter(n => n.notification_type === "progress").length, color: C.green },
    { id: "resume", label: "Resume", count: notifications.filter(n => n.notification_type === "resume").length, color: C.blue },
  ];

  const filtered = notifications
    .filter(n => filter === "all" || n.notification_type === filter)
    .filter(n => !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.message.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(168,85,247,.14)", color: C.purple }}><Bell size={18} /></div>
              <h1 className="text-xl font-bold text-white">Notifications</h1>
              {unreadCount > 0 && <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black text-white" style={{ background: C.red }}>{unreadCount}</div>}
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>Stay updated with your <Grad>learning progress and reminders</Grad>.</p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button type="button" onClick={() => void markAllRead()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold"
                style={{ background: "rgba(168,85,247,.12)", border: "1px solid rgba(168,85,247,.3)", color: C.purple }}>
                <CheckSquare size={13} /> Mark All Read
              </button>
            )}
            <button type="button" onClick={() => navigate("/settings")} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              <BellOff size={13} /> Manage Preferences
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl text-xs" style={{ background: withAlpha(C.red, "1F"), border: `1px solid ${C.red}`, color: C.red }}>
            {error}
          </div>
        )}

        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.muted }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search notifications by title or message…"
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
            style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl flex-wrap mb-5" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
          {types.map(t => (
            <button key={t.id} type="button" onClick={() => setFilter(t.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{ background: filter === t.id ? C.grad : "transparent", color: filter === t.id ? "#fff" : C.muted }}>
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-16 flex justify-center"><Loader2 size={28} className="animate-spin" style={{ color: C.purple }} /></div>
        ) : filtered.length === 0 ? (
          <Card className="p-16 flex flex-col items-center gap-4">
            <Bell size={28} style={{ color: C.purple }} />
            <div className="text-base font-bold text-white">All caught up!</div>
            <div className="text-sm" style={{ color: C.muted }}>You have no notifications matching this filter.</div>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {filtered.map(n => (
              <div key={n.id} className="flex items-start justify-between gap-4 p-4 rounded-2xl"
                style={{ background: !n.is_read ? "rgba(95,139,137,.1)" : C.card, border: `1px solid ${C.border}` }}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{n.title}</span>
                    {!n.is_read && <Pill label="New" color={C.cyan} />}
                  </div>
                  <p className="text-xs" style={{ color: C.muted }}>{n.message}</p>
                  <span className="text-xs" style={{ color: C.muted }}>{new Date(n.created_at).toLocaleString()}</span>
                </div>
                {!n.is_read && (
                  <button type="button" onClick={() => void markRead(n.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}>
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══
// PAGE 10: 404 NOT FOUND
// ═══

export default NotificationsPage;
