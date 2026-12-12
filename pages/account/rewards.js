import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Gift, History, QrCode as QrCodeIcon, RefreshCw } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getRewards } from "@/lib/accountData";
import { useToast } from "@/lib/ToastContext";
import { formatDate } from "@/lib/utils";

// Matches RewardsPage.dc.html exactly: membership/points banner, tier
// benefits, redemption catalog, points history - plus the in-store QR code
// (formerly its own page, pages/account/qr.js), now folded in as its own
// section here instead, matching the mobile app's rewards_screen.dart,
// where the code has always lived inside Rewards rather than as a separate
// screen.

// "Your in-store code" - a short-lived (5 min, see mk-backend/app/routers/
// auth.py's create_instore_token), purpose-scoped token rendered as a QR
// code, refreshed well before it can expire while this page stays open.
// Staff scan it (pages/admin/instore.js) to identify the customer before
// ringing up a walk-in sale, or to attach a phone order to their account -
// both award real rewards points.
const REFRESH_MARGIN_SECONDS = 60; // re-fetch this many seconds before the token would actually expire

function InstoreCodeSection() {
  const [dataUrl, setDataUrl] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [error, setError] = useState(null);
  const refreshTimer = useRef(null);
  const tickTimer = useRef(null);

  async function fetchToken() {
    setError(null);
    try {
      const res = await fetch("/api/account/instore-token", { method: "POST" });
      if (!res.ok) throw new Error("Couldn't generate a code right now");
      const { token, expires_in_seconds } = await res.json();
      const url = await QRCode.toDataURL(token, { width: 200, margin: 1 });
      setDataUrl(url);
      setSecondsLeft(expires_in_seconds);

      clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(fetchToken, Math.max(5, expires_in_seconds - REFRESH_MARGIN_SECONDS) * 1000);
    } catch {
      setError("Couldn't generate a code right now. Check your connection and try again.");
    }
  }

  useEffect(() => {
    fetchToken();
    tickTimer.current = setInterval(() => setSecondsLeft((s) => (s == null ? s : Math.max(0, s - 1))), 1000);
    return () => {
      clearTimeout(refreshTimer.current);
      clearInterval(tickTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="card card-pad" style={{ marginBottom: 20 }}>
      <h3 style={{ margin: "0 0 4px" }}>In-store code</h3>
      <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "0 0 14px", lineHeight: 1.55 }}>
        Show this to staff before checkout, or when picking up a phone order, to link it to your account and earn
        bonus points.
      </p>

      <div style={{ textAlign: "center" }}>
        {error ? (
          <div style={{ padding: "20px 10px" }}>
            <p style={{ color: "var(--red)", fontSize: 13.5, marginBottom: 14 }}>{error}</p>
            <button onClick={fetchToken} className="btn btn-secondary btn-sm">
              <RefreshCw size={14} strokeWidth={2.5} />
              Try again
            </button>
          </div>
        ) : dataUrl ? (
          <>
            <img
              src={dataUrl}
              alt="Your in-store code"
              width={200}
              height={200}
              style={{ margin: "0 auto", display: "block", maxWidth: "100%", height: "auto" }}
            />
            <div style={{ marginTop: 12, fontSize: 12, color: "var(--dark-gray)" }}>
              {secondsLeft != null && secondsLeft > 0
                ? `Refreshes automatically · valid for ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
                : "Refreshing…"}
            </div>
          </>
        ) : (
          <div style={{ padding: "50px 10px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, color: "var(--muted-gray)" }}>
            <QrCodeIcon size={28} strokeWidth={1.5} />
            Generating your code…
          </div>
        )}
      </div>
    </div>
  );
}

export default function RewardsPage({ rewards: initialRewards }) {
  const [rewards, setRewards] = useState(initialRewards);
  // Which catalog item is mid-redemption, or null - without this, a
  // double-click fired two POST /api/rewards/redeem calls before the first
  // response updated points_balance/affordability, redeeming the same
  // reward twice off one click-flurry.
  const [redeeming, setRedeeming] = useState(null);
  const { showToast } = useToast();

  async function redeem(catalogId) {
    setRedeeming(catalogId);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ catalog_id: catalogId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't redeem that reward.", { variant: "error" });
        return;
      }
      setRewards(await res.json());
      showToast("Redeemed. Your reward will apply to your next order.");
    } finally {
      setRedeeming(null);
    }
  }

  // Guests are redirected to sign-in server-side now (getServerSideProps
  // below) before this ever renders. This guard is for the one case that
  // can still reach here signed in: getRewards returning null on a
  // genuine backend fetch failure (see lib/accountData.js) - guarded
  // rather than dereferencing rewards.tier below unchecked, so a
  // transient hiccup shows a real message instead of a 500.
  if (!rewards) {
    return (
      <>
        <Navbar title="Rewards & Points" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Couldn&apos;t load your rewards right now. Please try again.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Rewards &amp; Points | MontKailash</title>
      </Head>
      <Navbar title="Rewards & Points" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 900 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 18px", color: "var(--deep-navy)", display: "flex", alignItems: "center", gap: 9 }}>
            <Gift size={20} strokeWidth={2.25} color="var(--teal)" />
            Rewards &amp; Points
          </h1>

          {/* Matches the mobile app's own rewards_screen.dart membership
              banner (not home_screen.dart's - this page IS Rewards, so no
              "View Rewards" button here, unlike the overview/home banner's
              card) - same robust row layout as that banner's later fix
              though: no flexWrap (so the card never drops to its own line
              on a narrow phone), text column grows/truncates instead, and
              the points card reuses the same responsive sizing classes
              (.membership-banner/.membership-points-card, see
              styles/globals.css) so both banners behave identically at
              every width instead of each having their own one-off mobile
              rules. */}
          <div
            className="surface-navy membership-banner"
            style={{
              borderRadius: "var(--radius-lg)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 20,
              boxShadow: "var(--shadow-md)",
            }}
          >
            <div style={{ flex: "1 1 auto", minWidth: 0 }}>
              <div className="eyebrow eyebrow-on-dark" style={{ marginBottom: 4 }}>Your membership</div>
              <div className="membership-tier-name" style={{ fontSize: 19, fontWeight: 800, marginBottom: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fff" }}>
                {rewards.tier.icon} {rewards.tier.name} Member
              </div>
              <div style={{ width: "100%", maxWidth: 220, height: 8, background: "rgba(255,255,255,0.25)", borderRadius: "var(--radius-pill)", overflow: "hidden", marginBottom: 8 }}>
                <div style={{ height: "100%", width: `${rewards.tier.pct}%`, background: "#fff" }} />
              </div>
              <div style={{ fontSize: 12, color: "#b8e6e0" }}>
                {rewards.tier.is_max_tier ? "You've reached the top tier" : `${rewards.tier.to_next} more points to ${rewards.tier.next_name}`}
              </div>
            </div>
            <div className="card membership-points-card" style={{ padding: 12, flex: "none", border: "none", borderRadius: 14 }}>
              <div style={{ fontSize: 11, color: "var(--dark-gray)", fontWeight: 700, letterSpacing: 0.4 }}>YOUR POINTS</div>
              <div style={{ fontSize: 20, fontWeight: 800, margin: "3px 0", color: "var(--deep-navy)" }}>
                {rewards.points_balance} <span style={{ fontSize: 11, fontWeight: 600, color: "var(--dark-gray)" }}>pts</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--dark-gray)" }}>${rewards.points_value} value</div>
            </div>
          </div>

          <InstoreCodeSection />

          <div className="card card-pad" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: "0 0 12px" }}>Your {rewards.tier.name} benefits</h3>
            {rewards.benefits.map((b, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--dark-gray)", padding: "6px 0", borderTop: i === 0 ? "none" : "1px solid var(--hairline)" }}>
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: "var(--teal-tint)",
                    color: "var(--teal-700)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  <Check size={11} strokeWidth={3} />
                </span>
                {b}
              </div>
            ))}
          </div>

          <div className="card card-pad" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: "0 0 14px" }}>Redeem your points</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
              {rewards.catalog.map((item) => {
                let label = "Not enough points";
                if (redeeming === item.id) label = "Redeeming…";
                else if (item.affordable) label = "Redeem";
                return (
                  <div key={item.id} className="card" style={{ padding: 16, boxShadow: "none" }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 4 }}>{item.label}</div>
                    <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: 12 }}>{item.cost} pts</div>
                    <button
                      type="button"
                      onClick={() => redeem(item.id)}
                      disabled={!item.affordable || redeeming === item.id}
                      className={item.affordable ? "btn btn-primary btn-sm btn-block" : "btn btn-sm btn-block"}
                      style={!item.affordable ? { background: "var(--light-gray)", color: "var(--dark-gray)", cursor: "not-allowed" } : undefined}
                    >
                      {label}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 12px", display: "flex", alignItems: "center", gap: 8 }}>
              <History size={16} strokeWidth={2.25} color="var(--dark-gray)" />
              Points history
            </h3>
            {rewards.history.map((h) => (
              <div key={h.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: "1px solid var(--hairline)" }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>{h.reason}</div>
                  <div style={{ fontSize: 11, color: "var(--dark-gray)" }}>{formatDate(h.created_at)}</div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, color: h.points >= 0 ? "var(--teal-700)" : "var(--red)" }}>
                  {h.points >= 0 ? "+" : ""}
                  {h.points} pts
                </div>
              </div>
            ))}
            {rewards.history.length === 0 && <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No activity yet.</p>}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  // Was rendering a "Sign in to see your rewards" page for guests - bottom
  // nav bar linked straight here, so a guest tapping it got a dead end
  // instead of a path to actually sign in, same gap checkout.js already
  // solves this way for its own flow.
  if (!user) {
    return { redirect: { destination: "/account/login?returnTo=/account/rewards", permanent: false } };
  }
  const rewards = await getRewards(req);
  return { props: { rewards } };
}
