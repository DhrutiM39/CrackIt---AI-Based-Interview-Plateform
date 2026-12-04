import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useAuth } from "../AuthContext";
import { C, Card, Pill, SecHead } from "../shared/uiPrimitives";
import { Check,
  User, Camera, Pencil,
} from "lucide-react";

import { profileApi,
} from "../../lib/api";

function ProfilePage() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [targetRole, setTargetRole] = useState(user?.target_job_role || "");
  const [expLevel, setExpLevel] = useState(user?.experience_level || "Fresher");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    profileApi
      .get()
      .then((p) => {
        setFullName(p.full_name || "");
        setTargetRole(p.target_job_role || "");
        setExpLevel(p.experience_level || "Fresher");
        updateUser({
          full_name: p.full_name,
          target_job_role: p.target_job_role ?? undefined,
          experience_level: p.experience_level ?? undefined,
          streak_count: p.streak_count,
          role: p.role,
          is_verified: p.is_verified,
        });
      })
      .catch((err: unknown) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load profile.");
      });
  }, [updateUser]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const updated = await profileApi.update({
        full_name: fullName.trim() || user?.full_name || "User",
        target_job_role: targetRole.trim(),
        experience_level: expLevel,
      });
      updateUser({
        full_name: updated.full_name,
        target_job_role: updated.target_job_role ?? undefined,
        experience_level: updated.experience_level ?? undefined,
      });
      setEditing(false);
      setStatusMsg("Profile saved.");
      toast.success("Profile saved.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save profile.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadingPhoto) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await profileApi.uploadPhoto(file);
      if (res.signed_url) setPhotoUrl(res.signed_url);
      updateUser({ profile_photo: res.profile_photo });
      setStatusMsg("Profile photo updated.");
      toast.success("Profile photo updated.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Photo upload failed (JPG/PNG <= 2 MB).";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const nameParts = (fullName || user?.full_name || "User Profile").trim().split(/\s+/);
  const initials = (nameParts.map(p => p[0]).join("") || "U").toUpperCase().slice(0, 2);

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 max-w-5xl mx-auto space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(168,85,247,.14)", color: C.purple }}><User size={18} /></div>
              <h1 className="text-xl font-bold text-white">User Profile</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>Manage your personal information, role goal, and avatar.</p>
          </div>
          {editing ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditing(false)} className="px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={() => void handleSave()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: C.grad }}>
                <Check size={14} /> {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setEditing(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
              <Pencil size={14} /> Edit Profile
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(155,175,156,.12)", border: "1px solid rgba(155,175,156,.35)", color: C.green }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", border: "1px solid rgba(201,107,104,.35)", color: C.red }}>
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-5">
            <Card className="p-6 flex flex-col items-center gap-4">
              <div className="relative">
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile avatar" className="w-24 h-24 rounded-full object-cover" style={{ border: `2px solid ${C.purple}` }} />
                ) : (
                  <div className="w-24 h-24 rounded-full flex items-center justify-center text-3xl font-black text-white"
                    style={{ background: C.grad }}>{initials}</div>
                )}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  aria-label="Upload profile photo"
                  className="hidden"
                  onChange={handlePhotoSelect}
                />
                <button type="button" disabled={uploadingPhoto} onClick={() => photoInputRef.current?.click()}
                  aria-label="Change profile photo"
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-60"
                  style={{ background: C.purple, border: `2px solid ${C.bg}` }}>
                  <Camera size={13} className="text-white" />
                </button>
              </div>
              <div className="text-center">
                <div className="text-lg font-black text-white">{fullName || user?.full_name || "User"}</div>
                <div className="text-sm" style={{ color: C.muted }}>{targetRole || "Set target job role"}</div>
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  <Pill label={expLevel} color={C.purple} />
                  <Pill label={user?.is_verified === false ? "Unverified" : "Verified"} color={user?.is_verified === false ? C.amber : C.green} />
                </div>
              </div>
            </Card>
          </div>

          <div className="md:col-span-2 space-y-5">
            <Card className="p-6 space-y-4">
              <SecHead icon={<User size={16} />} title="Account Details" sub="Persisted directly to your CrackIt profile" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-fullname" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Full Name</label>
                  <input id="profile-fullname" value={fullName} readOnly={!editing} onChange={e => setFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>
                <div>
                  <label htmlFor="profile-email" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Email Address</label>
                  <input id="profile-email" value={user?.email || ""} readOnly
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none opacity-80"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>
                <div>
                  <label htmlFor="profile-role" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Target Job Role</label>
                  <input id="profile-role" value={targetRole} readOnly={!editing} onChange={e => setTargetRole(e.target.value)} placeholder="e.g. Backend Engineer"
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>
                <div>
                  <label htmlFor="profile-exp" className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Experience Level</label>
                  <select id="profile-exp" value={expLevel} disabled={!editing} onChange={e => setExpLevel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
                    {["Fresher", "0-1 year", "1-3 years", "3-5 years", "5+ years"].map(lvl => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <button type="button" onClick={() => navigate("/resume")} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}>
                  Open Resume Analyzer
                </button>
                <button type="button" onClick={() => navigate("/linkedin")} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.purple }}>
                  Open LinkedIn Analyzer
                </button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══
// PAGE 8: SETTINGS
// ═══

export default ProfilePage;
