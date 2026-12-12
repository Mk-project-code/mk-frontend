import Link from "next/link";
import { STORES, todaysHours } from "@/lib/stores";

// Sitewide footer for storefront + account pages (admin has its own,
// deliberately separate chrome - see AdminShell). Every link here points
// at a route that actually exists in this app; nothing here is a stand-in
// for a page that hasn't been built (no "Careers"/"Blog"/etc.).
//
// No Shop/Account link columns - MobileTabBar.js's bottom tab bar
// (Home/Shop/Orders/Account/Cart) already covers everything those used to
// hold (All products, New arrivals, Accessories, Sign in, Orders &
// receipts, Rewards), and it's always on screen at the same time on
// mobile, so those columns were pure duplication. Compare/Wishlist (the
// two links that had no tab-bar equivalent) are still reachable from the
// header's icon row, not orphaned by dropping this section - just not
// repeated a third time here too.

const LEGAL_LINKS = [
  { label: "Terms of sale", href: "/legal?doc=terms" },
  { label: "Privacy policy", href: "/legal?doc=privacy" },
  { label: "Accessibility", href: "/legal?doc=accessibility" },
];

export default function Footer() {
  return (
    <footer className="mk-footer">
      <div className="mk-footer-grid container" style={{ padding: "48px 24px 32px" }}>
        <div>
          {/* Real logo file, not a generic Leaf icon standing in for it -
              matches DashboardSidebar.js/AgeGate.js, which already use the
              real /mk-logo.svg here. */}
          {/* The logo's fills (#1a6fa1/#00b3c3/etc., see public/mk-logo.svg)
              are tuned for a white backdrop, same as every other place it's
              used (Navbar, AgeGate, DashboardSidebar) - all light
              backgrounds. This footer is the one dark, saturated
              background it sits on, so it gets its own white plate here
              rather than a recolored logo variant just for this spot. */}
          <div style={{ display: "inline-block", background: "#fff", borderRadius: "var(--radius-sm)", padding: "8px 14px", marginBottom: 12 }}>
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 40, display: "block" }} />
          </div>
          <p style={{ fontSize: 13, lineHeight: 1.6, maxWidth: 280, color: "#d7ede8" }}>
            Licensed cannabis retail in Ontario. Exact per-store pricing and stock, no guesswork, no fabricated
            claims.
          </p>
        </div>

        <div>
          <div className="mk-footer-heading">Our stores</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {STORES.map((s) => (
              <div key={s.id} style={{ fontSize: 13, lineHeight: 1.5 }}>
                <div style={{ fontWeight: 700, color: "#fff", marginBottom: 1 }}>{s.name}</div>
                <div style={{ color: "#d7ede8" }}>
                  {s.address} · {todaysHours(s)} today
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        style={{
          borderTop: "1px solid rgba(255,255,255,0.08)",
          padding: "18px 24px",
        }}
      >
        <div
          className="container"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            padding: 0,
            fontSize: 12,
            color: "#d7ede8",
          }}
        >
          <span>
            © {new Date().getFullYear()} MontKailash Cannabis. Cannabis Retail · Ontario. 19+ only.{" "}
            {/* Deliberately low-contrast and apart from LEGAL_LINKS above - staff/admin sign-in, not something
                a customer needs surfaced in the main nav. Still real, visible, focusable text (not display:none
                or a bare glyph) so it's reachable without memorizing /admin/login. */}
            <Link href="/admin/login" style={{ color: "#a8d9cd", fontSize: 11 }}>
              Staff
            </Link>{" "}
            ·{" "}
            <Link href="/brand/login" style={{ color: "#a8d9cd", fontSize: 11 }}>
              Brand
            </Link>
          </span>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} style={{ color: "#d7ede8" }}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
