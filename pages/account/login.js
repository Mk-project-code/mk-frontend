import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Script from "next/script";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/lib/AuthContext";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { passwordPolicyError } from "@/lib/utils";

// Blank hides the button entirely (see .env.local.example) rather than
// rendering a broken one - same "missing config visible, not silently
// broken" rule mk-backend's own settings follow.
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

// Matches AuthPage.dc.html exactly: a sign-in/create-account tab switcher,
// forgot-password inline confirmation, guest-checkout note.
//
// Uses Navbar + Footer (not AgeGate's full-bleed centered layout) - this is
// a normal in-app page a signed-out visitor navigates to, not a first-visit
// gate.

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup'

  useEffect(() => {
    if (router.query.mode === "signup") setMode("signup");
    // A referral link (AccountNav.js's "Copy code" card) points here with
    // ?ref=<code> - jump straight to the signup tab, since receiving a
    // referral link only makes sense for someone who doesn't have an
    // account yet.
    if (typeof router.query.ref === "string") setMode("signup");
  }, [router.query.mode, router.query.ref]);

  const referralCode = typeof router.query.ref === "string" ? router.query.ref : null;

  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [signinError, setSigninError] = useState("");
  const [signinSubmitting, setSigninSubmitting] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPasswordConfirm, setSignupPasswordConfirm] = useState("");
  const [signupError, setSignupError] = useState("");
  const [signupSubmitting, setSignupSubmitting] = useState(false);

  // One Google button handles both sign-in and sign-up - mk-backend's
  // POST /auth/google creates the account on first use, so there's no
  // separate "mode" to track the way the password forms below have.
  const [googleError, setGoogleError] = useState("");
  const [googleScriptReady, setGoogleScriptReady] = useState(false);
  const googleButtonRef = useRef(null);

  async function handleGoogleCredential(response) {
    setGoogleError("");
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id_token: response.credential, referral_code: referralCode || undefined }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setGoogleError(body.detail || "Google sign-in failed.");
        return;
      }
      await refresh();
      router.push(typeof router.query.returnTo === "string" ? router.query.returnTo : "/account");
    } catch {
      setGoogleError("Something went wrong. Please check your connection and try again.");
    }
  }

  // Waits on both the GSI script (Script's onLoad below) and the button's
  // own DOM node existing - renderButton needs a real element to mount
  // into, and this effect can re-run before that ref is attached yet on
  // the very first render.
  useEffect(() => {
    if (!googleScriptReady || !GOOGLE_CLIENT_ID || !googleButtonRef.current) return;
    window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleCredential });
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      shape: "pill",
      width: 352,
      text: "continue_with",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleScriptReady]);

  async function doSignIn(e) {
    e.preventDefault();
    setSigninError("");
    setSigninSubmitting(true);
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: signinEmail, password: signinPassword }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSigninError(body.detail || "Incorrect email or password.");
        return;
      }
      await refresh();
      router.push(typeof router.query.returnTo === "string" ? router.query.returnTo : "/account");
    } catch {
      // A network blip here used to leave the button silently resetting
      // with no feedback at all - lib/AuthContext.js/CartContext.js
      // already catch for exactly this reason, this form just hadn't.
      setSigninError("Something went wrong. Please check your connection and try again.");
    } finally {
      setSigninSubmitting(false);
    }
  }

  async function doSignUp(e) {
    e.preventDefault();
    setSignupError("");
    const policyError = passwordPolicyError(signupPassword);
    if (policyError) {
      setSignupError(policyError);
      return;
    }
    if (signupPassword !== signupPasswordConfirm) {
      setSignupError("Passwords don't match.");
      return;
    }
    setSignupSubmitting(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: signupName, email: signupEmail, password: signupPassword, referral_code: referralCode }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSignupError(body.detail || "Couldn't create your account.");
        return;
      }
      await refresh();
      router.push(typeof router.query.returnTo === "string" ? router.query.returnTo : "/account");
    } catch {
      setSignupError("Something went wrong. Please check your connection and try again.");
    } finally {
      setSignupSubmitting(false);
    }
  }

  async function requestPasswordReset() {
    setResetError("");
    setResetSubmitting(true);
    try {
      await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: signinEmail }),
      });
      setResetRequested(true);
    } catch {
      // This request had no error handling at all before - a network blip
      // left "Forgot password?" looking clicked with zero feedback, not
      // even a silent no-op like the other two forms had.
      setResetError("Something went wrong. Please check your connection and try again.");
    } finally {
      setResetSubmitting(false);
    }
  }

  return (
    <>
      <Head>
        <title>Sign in | MontKailash</title>
      </Head>
      <Navbar hideSubpageHeader hideMobileTabBar />
      <main id="main-content" className="container" style={{ padding: "48px 24px 80px" }}>
        <div className="card card-pad" style={{ maxWidth: 400, margin: "0 auto", boxShadow: "var(--shadow-md)" }}>
          {/* No nav chrome reaches this page on mobile (hideSubpageHeader
              above drops the back-arrow bar) - the logo here is what
              carries the brand identity instead, same role the top bar's
              logo plays everywhere else. */}
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 56 }} />
          </div>

          {GOOGLE_CLIENT_ID && (
            <>
              <Script
                src="https://accounts.google.com/gsi/client"
                strategy="afterInteractive"
                onLoad={() => setGoogleScriptReady(true)}
              />
              {/* Google's own renderButton draws into this div directly
                  (not a React-controlled element) - same single button
                  regardless of which tab (Sign in / Create account) is
                  selected below, since POST /auth/google handles both. */}
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                <div ref={googleButtonRef} />
              </div>
              {googleError && (
                <div role="alert" style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, textAlign: "center", marginBottom: 12 }}>
                  {googleError}
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0 20px" }}>
                <div style={{ flex: 1, height: 1, background: "var(--light-gray)" }} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted-gray)" }}>OR</span>
                <div style={{ flex: 1, height: 1, background: "var(--light-gray)" }} />
              </div>
            </>
          )}

          {/* Base UI's Tabs ships generic shadcn grey (bg-muted/
              bg-background) with no brand color at all - restyled inline
              here to the app's own --teal "active state" token (same
              color as the Sign in button below), rather than editing the
              shared components/ui/tabs.jsx primitive used elsewhere
              (pages/products/[id].js's table/map toggle) for a
              brand-matching look that's really just this card's. */}
          <Tabs value={mode} onValueChange={setMode} style={{ marginBottom: 22 }}>
            <TabsList style={{ width: "100%", height: "auto", padding: 4, background: "var(--light-gray)", borderRadius: "var(--radius-pill)" }}>
              <TabsTrigger
                value="signin"
                style={{
                  flex: 1,
                  padding: "9px 0",
                  borderRadius: "var(--radius-pill)",
                  fontWeight: 700,
                  background: mode === "signin" ? "var(--teal)" : "transparent",
                  color: mode === "signin" ? "#fff" : "var(--dark-gray)",
                }}
              >
                Sign in
              </TabsTrigger>
              <TabsTrigger
                value="signup"
                style={{
                  flex: 1,
                  padding: "9px 0",
                  borderRadius: "var(--radius-pill)",
                  fontWeight: 700,
                  background: mode === "signup" ? "var(--teal)" : "transparent",
                  color: mode === "signup" ? "#fff" : "var(--dark-gray)",
                }}
              >
                Create account
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {mode === "signin" && (
            <form onSubmit={doSignIn}>
              <h1 style={{ fontSize: 19, margin: "0 0 4px", color: "var(--charcoal)" }}>Welcome back</h1>
              <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 20px" }}>
                Sign in to see your points, favorites and order history.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 6 }}>
                <div>
                  <label className="field-label" htmlFor="signin-email">
                    Email
                  </label>
                  <input
                    id="signin-email"
                    type="email"
                    required
                    value={signinEmail}
                    onChange={(e) => setSigninEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input"
                    aria-invalid={signinError ? "true" : undefined}
                    aria-describedby={signinError ? "signin-error" : undefined}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="signin-password">
                    Password
                  </label>
                  <input
                    id="signin-password"
                    type="password"
                    required
                    value={signinPassword}
                    onChange={(e) => setSigninPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input"
                    aria-invalid={signinError ? "true" : undefined}
                    aria-describedby={signinError ? "signin-error" : undefined}
                  />
                </div>
              </div>
              {signinError && (
                <div id="signin-error" role="alert" style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 10 }}>
                  {signinError}
                </div>
              )}
              <button
                type="button"
                onClick={requestPasswordReset}
                disabled={resetSubmitting}
                style={{ display: "block", marginLeft: "auto", textAlign: "right", fontSize: 12, color: "var(--teal-700)", fontWeight: 700, cursor: "pointer", marginBottom: 16, background: "none", border: "none", padding: 0, font: "inherit" }}
              >
                {resetSubmitting ? "Sending…" : "Forgot password?"}
              </button>
              {resetRequested && (
                <div style={{ fontSize: 12, color: "var(--teal-700)", fontWeight: 600, marginBottom: 14, textAlign: "right" }}>
                  ✓ If that email has an account, a code was sent.{" "}
                  <Link href={`/account/reset-password?email=${encodeURIComponent(signinEmail)}`} style={{ textDecoration: "underline" }}>
                    Enter code
                  </Link>
                </div>
              )}
              {resetError && (
                <div role="alert" style={{ fontSize: 12, color: "var(--red)", fontWeight: 600, marginBottom: 14, textAlign: "right" }}>
                  {resetError}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-block" disabled={signinSubmitting}>
                {signinSubmitting ? "Signing in…" : "Sign in"}
              </button>
              <div style={{ fontSize: 12, color: "var(--muted-gray)", marginTop: 16, textAlign: "center" }}>
                {router.query.returnTo === "/checkout"
                  ? "Sign in to complete your order. You can still browse and build a cart as a guest."
                  : "Browsing and building a cart is always available as a guest. An account is needed at checkout."}
              </div>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={doSignUp}>
              <h1 style={{ fontSize: 19, margin: "0 0 4px", color: "var(--charcoal)" }}>Create your account</h1>
              <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 20px" }}>
                Get points on every order, price alerts, and one-tap reorders.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 6 }}>
                <div>
                  <label className="field-label" htmlFor="signup-name">
                    Full name
                  </label>
                  <input
                    id="signup-name"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Jordan Lee"
                    className="input"
                    aria-invalid={signupError ? "true" : undefined}
                    aria-describedby={signupError ? "signup-error" : undefined}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="signup-email">
                    Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input"
                    aria-invalid={signupError ? "true" : undefined}
                    aria-describedby={signupError ? "signup-error" : undefined}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="signup-password">
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    required
                    minLength={8}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    className="input"
                    aria-invalid={signupError ? "true" : undefined}
                    aria-describedby={signupError ? "signup-password-hint signup-error" : "signup-password-hint"}
                  />
                  <div id="signup-password-hint" style={{ fontSize: 11.5, color: "var(--dark-gray)", marginTop: 4 }}>
                    At least 8 characters, with an uppercase letter, a lowercase letter, and a number.
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="signup-password-confirm">
                    Confirm password
                  </label>
                  <input
                    id="signup-password-confirm"
                    type="password"
                    required
                    value={signupPasswordConfirm}
                    onChange={(e) => setSignupPasswordConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="input"
                    aria-invalid={signupError ? "true" : undefined}
                    aria-describedby={signupError ? "signup-error" : undefined}
                  />
                </div>
              </div>
              {signupError && (
                <div id="signup-error" role="alert" style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, margin: "10px 0" }}>
                  {signupError}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 10 }} disabled={signupSubmitting}>
                {signupSubmitting ? "Creating account…" : "Create account"}
              </button>
              <div style={{ fontSize: 11.5, color: "var(--muted-gray)", marginTop: 14, textAlign: "center" }}>
                By creating an account you confirm you are 19+ and agree to our Terms and Privacy Policy.
              </div>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
