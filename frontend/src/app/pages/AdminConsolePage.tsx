import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, RefreshCw, Shield, Trash2 } from "lucide-react";
import { adminApi, type AuditLogEntry } from "../../lib/api";
import { C, withAlpha } from "../shared/uiPrimitives";

export default function AdminConsolePage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cleanupMsg, setCleanupMsg] = useState<string | null>(null);
  const [runningCleanup, setRunningCleanup] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getAuditLogs();
      setLogs(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();
  }, []);

  const handleRetentionCleanup = async () => {
    if (runningCleanup) return;
    setRunningCleanup(true);
    setCleanupMsg(null);
    setError(null);
    try {
      const res = await adminApi.cleanupLinkedInRetention();
      const msg = `Retention cleanup complete: ${res.deleted_count} records purged (>${res.retention_days} days).`;
      setCleanupMsg(msg);
      toast.success(msg);
      await loadLogs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Retention cleanup failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setRunningCleanup(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6" style={{ scrollbarWidth: "none" }}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(95,139,137,.16)", color: C.purple }}>
                <Shield size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Admin Security Console</h1>
            </div>
            <p className="text-sm ml-11" style={{ color: C.muted }}>
              Inspect security audit logs and run retention maintenance tasks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadLogs()}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-60"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh Logs
            </button>
            <button
              type="button"
              onClick={() => void handleRetentionCleanup()}
              disabled={runningCleanup}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-60"
              style={{ background: C.grad }}
            >
              <Trash2 size={13} /> {runningCleanup ? "Cleaning..." : "Run 30-Day LinkedIn Cleanup"}
            </button>
          </div>
        </div>

        {cleanupMsg && (
          <div className="p-3 rounded-xl text-xs font-medium" style={{ background: "rgba(155,175,156,.12)", border: "1px solid rgba(155,175,156,.3)", color: C.green }}>
            {cleanupMsg}
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 rounded-xl text-xs flex items-center gap-2" style={{ background: withAlpha(C.red, "1F"), border: `1px solid ${C.red}`, color: C.red }}>
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        <div className="rounded-2xl p-5" style={{ background: C.card, border: `1px solid ${C.border}` }}>
          <div className="text-sm font-bold text-white mb-4">Recent Security Audit Events ({logs.length})</div>
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 size={24} className="animate-spin" style={{ color: C.purple }} />
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: C.muted }}>
              No security audit events recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ color: C.muted, borderBottom: `1px solid ${C.border}` }}>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">User ID</th>
                    <th className="py-2 pr-4">Resource</th>
                    <th className="py-2 pr-4">IP Address</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td className="py-2.5 pr-4 font-semibold text-white">{log.action}</td>
                      <td className="py-2.5 pr-4 font-mono" style={{ color: C.muted }}>{log.user_id || "—"}</td>
                      <td className="py-2.5 pr-4" style={{ color: C.muted }}>
                        {log.resource_type ? `${log.resource_type}${log.resource_id ? ` #${log.resource_id}` : ""}` : "—"}
                      </td>
                      <td className="py-2.5 pr-4 font-mono" style={{ color: C.muted }}>{log.ip_address || "—"}</td>
                      <td className="py-2.5" style={{ color: C.muted }}>{new Date(log.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
