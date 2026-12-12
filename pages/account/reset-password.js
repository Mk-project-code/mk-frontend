import Head from "next/head";
import { useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { passwordPolicyError } from "@/lib/utils";

// Step 2 of the forgot-password flow, reached from login.js's "Forgot
// password?" confirmation. Step 1 (POST /api/auth/request-password-reset)
// emails a 6-digit OTP (see mk-backend/app/routers/auth.py's
// request_password_reset + app/email_utils.py) - this page collects that
// code plus a new password and calls the matching /reset-password
// endpoint. Email is prefilled from the query string but always editable,
// since a customer might land here after the fact without it.

export default function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState(typeof router.query.email === "string" ? router.query.email : "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const policyError = passwordPolicyError(newPassword);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, otp: otp.trim(), new_password: newPassword }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || "Couldn't reset your password.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Head>
        <title>Reset password | MontKailash</title>
      </Head>
      <Navbar hideSubpageHeader hideMobileTabBar />
      <main id="main-content" className="container" style={{ padding: "48px 24px 80px" }}>
        <div className="card card-pad" style={{ maxWidth: 400, margin: "0 auto", boxShadow: "var(--shadow-md)" }}>
          {/* No nav chrome reaches this page on mobile (hideSubpageHeader
              above drops the back-arrow bar, matching login.js) - the logo
              here carries the brand identity instead. */}
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 56 }} />
          </div>
          {done ? (
            <>
              <h1 style={{ fontSize: 19, margin: "0 0 8px", color: "var(--charcoal)" }}>Password reset</h1>
              <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 20px" }}>
                Your password has been changed. Sign in with your new password.
              </p>
              <Link href="/account/login" className="btn btn-primary btn-block">
                Sign in
              </Link>
            </>
          ) : (
            <form onSubmit={onSubmit}>
              <h1 style={{ fontSize: 19, margin: "0 0 4px", color: "var(--charcoal)" }}>Enter your reset code</h1>
              <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 20px" }}>
                Check your email for a 6-digit code - it expires in 10 minutes.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 14 }}>
                <div>
                  <label className="field-label" htmlFor="reset-email">
                    Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reset-otp">
                    Reset code
                  </label>
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reset-new-password">
                    New password
                  </label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    className="input"
                    aria-describedby="reset-password-hint"
                  />
                  <div id="reset-password-hint" style={{ fontSize: 11.5, color: "var(--dark-gray)", marginTop: 4 }}>
                    At least 8 characters, with an uppercase letter, a lowercase letter, and a number.
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="reset-confirm-password">
                    Confirm new password
                  </label>
                  <input
                    id="reset-confirm-password"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="input"
                  />
                </div>
              </div>
              {error && (
                <div role="alert" style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 14 }}>
                  {error}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "Resetting…" : "Reset password"}
              </button>
              <div style={{ fontSize: 12, color: "var(--muted-gray)", marginTop: 16, textAlign: "center" }}>
                <Link href="/account/login">Back to sign in</Link>
              </div>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
