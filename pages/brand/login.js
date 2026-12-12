import Head from "next/head";
import { useState } from "react";
import { useRouter } from "next/router";

// See pages/admin/login.js's comment - same pattern, brand-portal cookie.
// Separate page/cookie from both customer /account/login and staff
// /admin/login - a brand login must never double as either.

export default function BrandLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function doSignIn(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/brand/signin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || "Incorrect email or password.");
        return;
      }
      router.push("/brand/products");
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Head>
        <title>Brand sign in | MontKailash</title>
      </Head>
      <div className="surface-navy" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <form onSubmit={doSignIn} className="card" style={{ maxWidth: 380, width: "100%", padding: 36, boxShadow: "var(--shadow-lg)", color: "var(--charcoal)" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginBottom: 26, textAlign: "center" }}>
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 44 }} />
            <h1 style={{ fontSize: 12.5, fontWeight: 700, color: "var(--dark-gray)", margin: 0, textTransform: "uppercase", letterSpacing: "0.04em" }}>Brand portal</h1>
            <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: 0 }}>Brand sign-in only.</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 8 }}>
            <div>
              <label className="field-label" htmlFor="brand-email">
                Email
              </label>
              <input
                id="brand-email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourbrand.com"
                aria-invalid={error ? "true" : undefined}
                aria-describedby={error ? "brand-signin-error" : undefined}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="brand-password">
                Password
              </label>
              <input
                id="brand-password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                aria-invalid={error ? "true" : undefined}
                aria-describedby={error ? "brand-signin-error" : undefined}
              />
            </div>
          </div>

          {error && (
            <div id="brand-signin-error" role="alert" style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginTop: 6, marginBottom: 8 }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 12 }} disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </>
  );
}
