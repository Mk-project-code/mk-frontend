import Link from "next/link";
import { Check } from "lucide-react";
import ProductRail from "@/components/ProductRail";
import { useCart } from "@/lib/CartContext";

// The signed-out counterpart to DashboardContent.js, rendered inside the
// same DashboardSidebar + DashboardHeader shell (see pages/account/index.js)
// instead of the old standalone "Make it yours" card + site-wide Navbar -
// that mismatch (guest view looking like a different app from the signed-in
// dashboard) is what this replaces. No personal data is faked here (no
// points/orders/tier) - just the same sign-in pitch as before, restyled to
// match the dashboard's surface-teal banner language, plus a browsable
// product rail so the page isn't just an empty CTA.

const SIGNED_OUT_PERKS = [
  "Personalized picks & buy-again",
  "Points on every order",
  "Price alerts on products you follow",
  "Receipts & one-tap reorders",
];

export default function GuestDashboardContent({ newProducts }) {
  const { addItem } = useCart();
  const quickAdd = (product) => addItem(product.id).catch(() => {});

  return (
    <div style={{ minWidth: 0 }}>
      <div
        className="surface-teal"
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: "var(--radius-xl)",
          padding: "28px 28px",
          marginBottom: 24,
          boxShadow: "var(--shadow-md)",
        }}
      >
        <div style={{ position: "absolute", right: -10, top: -30, width: 220, height: 220, borderRadius: "50% 4% 50% 50%", background: "var(--blue-bg)", opacity: 0.4, pointerEvents: "none" }} />
        <div style={{ position: "relative", maxWidth: 460 }}>
          <div className="eyebrow eyebrow-on-dark" style={{ marginBottom: 6 }}>Make it yours</div>
          <div style={{ fontSize: 21, fontWeight: 800, marginBottom: 10, color: "#fff" }}>
            Sign in for a storefront built around you
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 }}>
            {SIGNED_OUT_PERKS.map((perk) => (
              <div key={perk} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#eaf9f6" }}>
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.2)",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  <Check size={11} strokeWidth={3} />
                </span>
                {perk}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/account/login" className="btn btn-primary">
              Sign in
            </Link>
            <Link href="/account/login?mode=signup" className="btn btn-secondary">
              Create account
            </Link>
          </div>
          <div style={{ fontSize: 11.5, color: "#eaf9f6", opacity: 0.85, marginTop: 12 }}>
            Guest checkout is always available, signing in is optional.
          </div>
        </div>
      </div>

      <ProductRail title="New arrivals" products={newProducts} onQuickAdd={quickAdd} viewAllHref="/products?sort=new" />
    </div>
  );
}
