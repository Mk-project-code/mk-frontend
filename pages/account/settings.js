import Head from "next/head";
import { useState } from "react";
import { User as UserIcon, Lock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { useToast } from "@/lib/ToastContext";
import { passwordPolicyError } from "@/lib/utils";

// Real, bounded scope: the User row only ever has name/email/password_hash
// (see mk-backend/app/models.py) - this page edits exactly what that
// schema supports (display name, password) rather than the coming-soon
// placeholder's wider "notification and privacy preferences" copy, which
// nothing in the data model backs yet. Email change isn't included here -
// it touches uniqueness + session identity, a separate follow-up.

export default function SettingsPage({ user: initialUser }) {
  const [name, setName] = useState(initialUser?.name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const { showToast } = useToast();

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't save your name.", { variant: "error" });
        return;
      }
      showToast("Name updated.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    const policyError = passwordPolicyError(newPassword);
    if (policyError) {
      showToast(policyError, { variant: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("New passwords don't match.", { variant: "error" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/account/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't change your password.", { variant: "error" });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed.");
    } finally {
      setSavingPassword(false);
    }
  }

  if (!initialUser) {
    return (
      <>
        <Navbar title="Profile & Settings" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your settings.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Profile &amp; Settings | MontKailash</title>
      </Head>
      <Navbar title="Profile & Settings" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 480 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 18px", color: "var(--deep-navy)" }}>Profile &amp; Settings</h1>

          <form onSubmit={saveProfile} className="card card-pad" style={{ marginBottom: 20 }}>
            <div className="section-heading" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                <UserIcon size={16} strokeWidth={2.25} color="var(--teal)" />
                Profile
              </h3>
            </div>
            <label htmlFor="settings-name" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--dark-gray)", display: "block", marginBottom: 6 }}>
              Name
            </label>
            <input
              id="settings-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ marginBottom: 6 }}
            />
            <div style={{ fontSize: 11.5, color: "var(--muted-gray)", marginBottom: 14 }}>{initialUser.email}</div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingProfile}>
              {savingProfile ? "Saving…" : "Save name"}
            </button>
          </form>

          <form onSubmit={savePassword} className="card card-pad">
            <div className="section-heading" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                <Lock size={16} strokeWidth={2.25} color="var(--teal)" />
                Password
              </h3>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
              <input
                type="password"
                placeholder="Current password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder="New password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                aria-describedby="new-password-hint"
              />
              <div id="new-password-hint" style={{ fontSize: 11.5, color: "var(--dark-gray)" }}>
                At least 8 characters, with an uppercase letter, a lowercase letter, and a number.
              </div>
              <input
                type="password"
                placeholder="Confirm new password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingPassword}>
              {savingPassword ? "Saving…" : "Change password"}
            </button>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  return { props: { user } };
}
