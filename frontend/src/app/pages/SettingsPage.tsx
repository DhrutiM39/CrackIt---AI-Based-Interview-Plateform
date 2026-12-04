import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAuth } from "../AuthContext";
import { useThemeMode } from "../ThemeContext";
import { validatePassword } from "../../lib/passwordPolicy";
import { C, withAlpha, Card, SecHead, ToggleSwitch } from "../shared/uiPrimitives";
import { Check, Bell,
  User, Shield, Download, Star, Globe, Lock, AlertTriangle, Mail, Palette, Moon, SlidersHorizontal,
} from "lucide-react";

import {
  authApi, profileApi, settingsApi, type SettingsData,
} from "../../lib/api";

function SettingsPage() {
  const { user, logout, updateUser } = useAuth();
  const { theme: activeTheme, setTheme } = useThemeMode();
  const navigate = useNavigate();
  const [section, setSection] = useState("account");
  const [fullNameInput, setFullNameInput] = useState(user?.full_name || "");
  const [settings, setSettings] = useState<SettingsData>({
    theme: activeTheme,
    language: "en",
    email_notifications: true,
    push_notifications: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsErr, setSettingsErr] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  useEffect(() => {
    settingsApi
      .get()
      .then((res) => {
        setSettings(res);
        if (res.theme === "light" || res.theme === "dark" || res.theme === "system") {
          setTheme(res.theme);
        }
      })
      .catch((err: unknown) => setSettingsErr(err instanceof Error ? err.message : "Failed to load settings."));
  }, [setTheme]);

  const persistSettings = async (patch: Partial<SettingsData>) => {
    setSavingSettings(true);
    setSettingsErr(null);
    setSettingsMsg(null);
    if (patch.theme === "light" || patch.theme === "dark" || patch.theme === "system") {
      setTheme(patch.theme);
    }
    try {
      const updated = await settingsApi.update(patch);
      setSettings(updated);
      setSettingsMsg("Settings saved.");
      toast.success("Settings saved.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save settings.";
      setSettingsErr(msg);
      toast.error(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveName = async () => {
    setSavingSettings(true);
    setSettingsErr(null);
    setSettingsMsg(null);
    try {
      const updated = await profileApi.update({ full_name: fullNameInput.trim() || user?.full_name || "User" });
      updateUser({ full_name: updated.full_name });
      setSettingsMsg("Account name saved.");
    } catch (err: unknown) {
      setSettingsErr(err instanceof Error ? err.message : "Failed to save account name.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportMyData = async () => {
    setSettingsErr(null);
    try {
      const payload = await settingsApi.exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "crackit_account_export.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSettingsMsg("Data export downloaded.");
    } catch (err: unknown) {
      setSettingsErr(err instanceof Error ? err.message : "Failed to export data.");
    }
  };

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    setSettingsErr(null);
    try {
      await settingsApi.deleteAccount();
      logout();
      navigate("/login", { replace: true });
    } catch (err: unknown) {
      setSettingsErr(err instanceof Error ? err.message : "Failed to delete account.");
      setDeleting(false);
    }
  };

  const sections = [
    { id: "account", label: "Account", icon: <User size={15} /> },
    { id: "security", label: "Security", icon: <Shield size={15} /> },
    { id: "notifications", label: "Notifications", icon: <Bell size={15} /> },
    { id: "privacy", label: "Privacy", icon: <Lock size={15} /> },
    { id: "appearance", label: "Appearance", icon: <Palette size={15} /> },
    { id: "language", label: "Language", icon: <Globe size={15} /> },
    { id: "danger", label: "Danger Zone", icon: <AlertTriangle size={15} /> },
  ];

  return (
    <div className="flex-1 overflow-hidden flex flex-col md:flex-row min-w-0">
      <nav
        aria-label="Settings sections"
        data-testid="settings-nav"
        className="w-full md:w-56 flex-shrink-0 border-b md:border-b-0 md:border-r overflow-x-auto md:overflow-y-auto py-3 md:py-4 px-2 flex md:flex-col gap-1"
        style={{ borderColor: C.border, scrollbarWidth: "none" }}
      >
        <div className="hidden md:block px-3 pb-3 mb-2 border-b" style={{ borderColor: C.border }}>
          <div className="text-xs font-black text-white">Settings</div>
          <div className="text-xs" style={{ color: C.muted }}>Manage your account</div>
        </div>
        {sections.map(s => (
          <button key={s.id} type="button" onClick={() => setSection(s.id)}
            className="flex-shrink-0 md:w-full flex items-center gap-2 md:gap-3 px-3 py-2 rounded-xl text-left transition-all whitespace-nowrap"
            style={{
              background: section === s.id ? (s.id === "danger" ? withAlpha(C.red, "1A") : C.gradSubtle) : "transparent",
              border: section === s.id ? `1px solid ${s.id === "danger" ? C.red : C.purple}` : "1px solid transparent",
              color: section === s.id ? (s.id === "danger" ? C.red : C.text) : s.id === "danger" ? C.red : C.muted,
            }}>
            {s.icon}<span className="text-xs md:text-sm">{s.label}</span>
          </button>
        ))}
      </nav>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-w-0" style={{ scrollbarWidth: "none" }}>
        {settingsMsg && (
          <div role="status" className="mb-4 max-w-2xl p-3 rounded-xl text-xs" style={{ background: withAlpha(C.green, "1F"), border: `1px solid ${withAlpha(C.green, "59")}`, color: C.green }}>
            {settingsMsg}
          </div>
        )}
        {settingsErr && (
          <div role="alert" className="mb-4 max-w-2xl p-3 rounded-xl text-xs" style={{ background: withAlpha(C.red, "1F"), border: `1px solid ${C.red}`, color: C.red }}>
            {settingsErr}
          </div>
        )}

        {section === "account" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Account Settings</div><div className="text-sm" style={{ color: C.muted }}>Update your personal details and email preferences.</div></div>
            <Card className="p-6">
              <SecHead icon={<User size={16} />} title="Profile Details" sub="Persisted via /profile" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="settings-fullname" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Full Name</label>
                  <input id="settings-fullname" value={fullNameInput} onChange={e => setFullNameInput(e.target.value)} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>
                <div>
                  <label htmlFor="settings-email" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Email</label>
                  <input id="settings-email" value={user?.email || ""} readOnly className="w-full px-3 py-2.5 rounded-xl text-sm outline-none opacity-75" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>
              </div>
              <button type="button" disabled={savingSettings} onClick={() => void handleSaveName()} className="mt-4 px-6 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60" style={{ background: C.grad }}>
                Save Changes
              </button>
            </Card>
            <Card className="p-5">
              <SecHead icon={<Mail size={16} />} title="Email Preferences" sub="Manage what emails you receive" />
              <div className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-medium text-white">Email Notifications</div>
                  <div className="text-xs" style={{ color: C.muted }}>Receive weekly summaries, interview reminders, and resume updates</div>
                </div>
                <ToggleSwitch ariaLabel="Email notifications" on={settings.email_notifications} onToggle={() => void persistSettings({ email_notifications: !settings.email_notifications })} />
              </div>
            </Card>
          </div>
        )}

        {section === "security" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Security Settings</div><div className="text-sm" style={{ color: C.muted }}>Keep your account safe and secure.</div></div>
            <Card className="p-6">
              <SecHead icon={<Lock size={16} />} title="Change Password" />
              <div className="space-y-3">
                {pwdError && (
                  <div role="alert" className="text-xs px-3 py-2 rounded-lg" style={{ background: withAlpha(C.red, "24"), color: C.red }}>
                    {pwdError}
                  </div>
                )}
                {pwdSuccess && (
                  <div role="status" className="text-xs px-3 py-2 rounded-lg" style={{ background: withAlpha(C.green, "24"), color: C.green }}>
                    {pwdSuccess}
                  </div>
                )}
                <div>
                  <label htmlFor="settings-current-pwd" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Current Password</label>
                  <input id="settings-current-pwd" type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                </div>
                <div>
                  <label htmlFor="settings-new-pwd" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>New Password</label>
                  <input id="settings-new-pwd" type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                </div>
                <div>
                  <label htmlFor="settings-confirm-pwd" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Confirm New Password</label>
                  <input id="settings-confirm-pwd" type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                </div>
                <button
                  type="button"
                  disabled={pwdSaving}
                  onClick={async () => {
                    setPwdError(null);
                    setPwdSuccess(null);
                    if (!currentPwd) {
                      setPwdError("Current password is required.");
                      return;
                    }
                    const policyErr = validatePassword(newPwd);
                    if (policyErr) {
                      setPwdError(policyErr);
                      return;
                    }
                    if (newPwd !== confirmPwd) {
                      setPwdError("New passwords do not match.");
                      return;
                    }
                    setPwdSaving(true);
                    try {
                      const res = await authApi.changePassword(currentPwd, newPwd);
                      setPwdSuccess(res.message || "Password updated successfully.");
                      setCurrentPwd("");
                      setNewPwd("");
                      setConfirmPwd("");
                    } catch (err: unknown) {
                      setPwdError(err instanceof Error ? err.message : "Failed to update password.");
                    } finally {
                      setPwdSaving(false);
                    }
                  }}
                  className="px-6 py-2.5 rounded-xl text-sm font-bold text-white mt-1"
                  style={{ background: C.grad, opacity: pwdSaving ? 0.7 : 1 }}>
                  {pwdSaving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </Card>
          </div>
        )}

        {section === "notifications" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Notification Preferences</div><div className="text-sm" style={{ color: C.muted }}>Control how and when you get notified.</div></div>
            <Card className="p-5">
              <SecHead icon={<Bell size={16} />} title="Delivery Channels" sub="Persisted to your account settings" />
              <div className="flex items-center justify-between py-3.5 border-b" style={{ borderColor: C.border }}>
                <div><div className="text-sm font-medium text-white">Push Notifications</div><div className="text-xs" style={{ color: C.muted }}>In-app reminders and study updates</div></div>
                <ToggleSwitch ariaLabel="Push notifications" on={settings.push_notifications} onToggle={() => void persistSettings({ push_notifications: !settings.push_notifications })} />
              </div>
              <div className="flex items-center justify-between py-3.5">
                <div><div className="text-sm font-medium text-white">Email Notifications</div><div className="text-xs" style={{ color: C.muted }}>Email alerts and reports</div></div>
                <ToggleSwitch ariaLabel="Email alerts" on={settings.email_notifications} onToggle={() => void persistSettings({ email_notifications: !settings.email_notifications })} />
              </div>
            </Card>
          </div>
        )}

        {section === "privacy" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Privacy & Data Export</div><div className="text-sm" style={{ color: C.muted }}>Download a portable copy of your CrackIt data.</div></div>
            <Card className="p-5">
              <SecHead icon={<Download size={16} />} title="Data Management" />
              <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div><div className="text-sm font-medium text-white">Export My Data (JSON)</div><div className="text-xs" style={{ color: C.muted }}>Download profile, analyses, interviews, roadmaps, and notifications</div></div>
                <button type="button" onClick={() => void handleExportMyData()} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: `${withAlpha(C.cyan, "12")}`, color: C.cyan, border: `1px solid ${withAlpha(C.cyan, "30")}` }}>
                  Export
                </button>
              </div>
            </Card>
          </div>
        )}

        {section === "appearance" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Appearance</div><div className="text-sm" style={{ color: C.muted }}>Choose your preferred theme setting.</div></div>
            <Card className="p-5">
              <SecHead icon={<Moon size={16} />} title="Theme" sub="Saved to /settings" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([
                  { key: "dark", label: "Dark Mode", icon: <Moon size={20} /> },
                  { key: "light", label: "Light Mode", icon: <Star size={20} /> },
                  { key: "system", label: "System Default", icon: <SlidersHorizontal size={20} /> },
                ] as const).map((t) => {
                  const active = (activeTheme || settings.theme) === t.key;
                  return (
                    <button key={t.key} type="button" onClick={() => void persistSettings({ theme: t.key })}
                      className="flex flex-col items-center gap-3 p-4 rounded-xl cursor-pointer"
                      style={{ background: active ? C.gradSubtle : C.surface, border: `1px solid ${active ? C.purple : C.border}` }}>
                      <div style={{ color: active ? C.purple : C.muted }}>{t.icon}</div>
                      <span className="text-xs font-semibold" style={{ color: active ? C.text : C.muted }}>{t.label}</span>
                      {active && <div className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: C.purple }}><Check size={9} className="text-white" /></div>}
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {section === "language" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold text-white mb-0.5">Language & Region</div><div className="text-sm" style={{ color: C.muted }}>Set your preferred application language.</div></div>
            <Card className="p-5">
              <SecHead icon={<Globe size={16} />} title="Language Settings" />
              <div>
                <label htmlFor="settings-language" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>App Language</label>
                <select id="settings-language" value={settings.language} onChange={(e) => void persistSettings({ language: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
                  {[{ code: "en", label: "English" }, { code: "hi", label: "Hindi" }, { code: "ta", label: "Tamil" }, { code: "te", label: "Telugu" }, { code: "gu", label: "Gujarati" }].map(o => (
                    <option key={o.code} value={o.code}>{o.label}</option>
                  ))}
                </select>
              </div>
            </Card>
          </div>
        )}

        {section === "danger" && (
          <div className="space-y-5 max-w-2xl">
            <div><div className="text-lg font-bold" style={{ color: C.red }}>Danger Zone</div><div className="text-sm" style={{ color: C.muted }}>Irreversible actions — proceed with caution.</div></div>
            <Card className="p-5" style={{ border: `1px solid ${withAlpha(C.red, "40")}` }}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1"><AlertTriangle size={15} style={{ color: C.red }} /><span className="text-sm font-bold" style={{ color: C.red }}>Delete Account</span></div>
                  <p className="text-xs leading-relaxed" style={{ color: C.muted }}>Permanently delete your account and all associated data via DELETE /settings/account.</p>
                </div>
                {!confirmDelete ? (
                  <button type="button" onClick={() => setConfirmDelete(true)} className="px-4 py-2 rounded-xl text-xs font-bold flex-shrink-0"
                    style={{ background: `${withAlpha(C.red, "12")}`, color: C.red, border: `1px solid ${withAlpha(C.red, "35")}` }}>
                    Delete Account
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button type="button" onClick={() => setConfirmDelete(false)} className="px-3 py-2 rounded-xl text-xs" style={{ background: C.surface, color: C.muted }}>
                      Cancel
                    </button>
                    <button type="button" disabled={deleting} onClick={() => void handleDeleteAccount()} className="px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: C.red }}>
                      {deleting ? "Deleting..." : "Confirm Delete"}
                    </button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══
// PAGE 9: NOTIFICATIONS
// ═══

export default SettingsPage;
