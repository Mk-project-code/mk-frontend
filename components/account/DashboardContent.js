import Link from "next/link";
import { Bell, Package, ArrowRight, ShoppingCart, Tag, Flower2, Info, TrendingDown } from "lucide-react";
import ProductRail from "@/components/ProductRail";
import ProductImage from "@/components/ProductImage";
import PurchaseInsights from "@/components/account/PurchaseInsights";
import { useCart } from "@/lib/CartContext";
import { formatCurrency } from "@/lib/utils";

// The signed-in account dashboard (membership card, stat row, product
// rails, purchase insights, recent order, favorites, price watches),
// shared between pages/account/index.js and pages/index.js's signed-in
// view so both stay in sync.
//
// Left out on purpose, not faked: a live map/driver-location/moving-ETA
// widget (Order.delivery_eta/delivery_driver are unpopulated display-only
// strings, no dispatch/geolocation system exists — see
// account/orders/[id]/track.js's identical note), a "Saved this year $"
// stat (no discount/savings concept exists anywhere in the data model),
// and a "Today's Picks" strip (redundant with the two rails below). The
// sidebar's referral/live-chat widgets are the same intentional omission
// AccountNav.js already documents.

// Bare (no card border/shadow of its own) — used as one cell in the single
// shared stat card below, matching the mockup's unified panel instead of
// five separately-boxed tiles.
function StatTile({ icon: Icon, label, value, bg, fg }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 5, flex: 1, minWidth: 0 }}>
      <div style={{ width: 28, height: 28, borderRadius: "50%", background: bg, color: fg, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        <Icon size={13} strokeWidth={2.25} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="stat-tile-label" style={{ marginBottom: 2, textTransform: "none", letterSpacing: "normal", fontWeight: 600, fontSize: 9, lineHeight: 1.2, minHeight: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>{label}</div>
        <div className="stat-tile-value" style={{ fontSize: 12.5 }}>{value}</div>
      </div>
    </div>
  );
}

// The order's real 4-step timeline (label/state_label/bg/fg), already
// computed server-side by order_timeline() in mk-backend/routers/orders.py
// — rendered as a horizontal stepper instead of the mockup's live map,
// which has no data behind it anywhere in this app.
function TimelineStepper({ timeline }) {
  return (
    <div style={{ display: "flex", alignItems: "center", marginTop: 14 }}>
      {timeline.map((step, i) => (
        <div key={step.label} style={{ display: "flex", alignItems: "center", flex: i < timeline.length - 1 ? 1 : "none" }}>
          <div className="timeline-step" style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: "none", width: 64 }}>
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: step.bg,
                color: step.fg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 700,
                flex: "none",
              }}
              title={step.state_label}
            >
              {step.icon}
            </div>
            <div style={{ fontSize: 9.5, color: "var(--dark-gray)", textAlign: "center", marginTop: 4, lineHeight: 1.2 }}>{step.label}</div>
          </div>
          {i < timeline.length - 1 && <div style={{ flex: 1, height: 2, background: step.bg === "#E5EAE6" ? "var(--light-gray)" : "var(--teal)", marginBottom: 16 }} />}
        </div>
      ))}
    </div>
  );
}

// Real product photo (ProductImage falls back to a colored initial tile
// itself when a product genuinely has no photo - see that component's own
// comment - so this never fakes an image, just reuses the same logic the
// rest of the site already uses instead of a separate colored-tile scheme).
function RowThumb({ product }) {
  return (
    <Link href={`/products/${product.id}`} style={{ flex: "none" }}>
      <ProductImage product={product} style={{ width: 40, height: 40 }} imgSizes="40px" fontSize={14} />
    </Link>
  );
}

function FavoritesCard({ wishlist, onQuickAdd }) {
  if (wishlist.length === 0) return null;
  return (
    <div className="card card-pad" style={{ marginBottom: 20 }}>
      <div className="section-heading" style={{ marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Your Favorites</h3>
        <Link href="/account/wishlist" style={{ fontSize: 12, fontWeight: 700, color: "var(--route-blue)" }}>
          View all
        </Link>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {wishlist.slice(0, 3).map(({ product }) => {
          const sizeFormat = [product.size, product.sub_category || product.category].filter(Boolean).join(" ");
          const subtitle = [sizeFormat, product.plant_type].filter(Boolean).join(" · ");
          return (
            <div key={product.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <RowThumb product={product} />
              <Link href={`/products/${product.id}`} style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--charcoal)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{product.product_name}</div>
                {subtitle && <div style={{ fontSize: 10, color: "var(--dark-gray)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subtitle}</div>}
              </Link>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--deep-navy)", flex: "none" }}>
                {product.retail_price_cad != null ? formatCurrency(product.retail_price_cad) : "—"}
              </div>
              <button
                onClick={() => onQuickAdd(product)}
                aria-label="Add to cart"
                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", background: "transparent", cursor: "pointer", flex: "none" }}
              >
                <ShoppingCart size={14} strokeWidth={2.25} color="var(--dark-gray)" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WatchesCard({ watches }) {
  if (watches.length === 0) return null;
  return (
    <div className="card card-pad">
      <div className="section-heading" style={{ marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Price Alerts</h3>
        <Link href="/account/watches" style={{ fontSize: 12, fontWeight: 700, color: "var(--route-blue)" }}>
          View all
        </Link>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {watches.slice(0, 3).map((w) => {
          const price = w.product.retail_price_cad != null ? Number(w.product.retail_price_cad) : null;
          const atTarget = w.threshold != null && price != null && price <= Number(w.threshold);
          return (
            <div key={w.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <RowThumb product={w.product} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--charcoal)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.product.product_name}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: atTarget ? "var(--teal-700)" : "var(--dark-gray)" }}>
                  {atTarget ? "At target price" : w.threshold != null ? `Alert ≤ ${formatCurrency(w.threshold)}` : "Notify on restock"}
                </div>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--deep-navy)", flex: "none" }}>
                {price != null ? formatCurrency(price) : "—"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// A brand-new account has no orders yet, so "Buy again"/Purchase Insights/
// Recent order all correctly no-op rather than faking history (see each
// component's own early-return above) - previously that left the whole
// dashboard body empty below the stat tiles for a first-time visitor.
// Real new-arrival products fill that space instead of inventing fake
// purchase history, same reasoning as GuestDashboardContent.js's own
// "New arrivals" rail for signed-out visitors - this is the signed-in,
// no-history-yet counterpart to that, not a sign-in pitch.
// Left column: just the rail, no banner above it - the membership card up
// top already carries the "welcome" visual weight, so a second teal
// gradient banner stacked right under it read as a duplicate rather than
// a distinct section. The actual welcome copy lives in
// NewAccountSideCard below instead, in the right column's "Recent order"
// slot, which is otherwise blank for a brand-new account.
function NewAccountRail({ newProducts, onQuickAdd }) {
  return <ProductRail title="New arrivals" products={newProducts} onQuickAdd={onQuickAdd} viewAllHref="/products?sort=new" compact />;
}

// Styled like the Recent order/Price Alerts cards it replaces (plain
// white card, not the teal hero treatment) specifically so it reads as a
// normal content card, not a second copy of the membership banner above.
function NewAccountSideCard() {
  return (
    <div className="card card-pad" style={{ marginBottom: 20 }}>
      <div className="eyebrow" style={{ marginBottom: 6 }}>Welcome to MontKailash</div>
      <div style={{ fontSize: 15, fontWeight: 800 }}>Your first order starts here</div>
      <div style={{ fontSize: 12.5, color: "var(--dark-gray)", marginTop: 6, marginBottom: 14 }}>
        Once you place an order, you&apos;ll see your buy again picks, purchase insights, and order history right on this page.
      </div>
      <Link href="/products" className="btn btn-primary btn-sm">
        Browse the shop
      </Link>
    </div>
  );
}

// A real, sitewide stat (see lib/dashboard.js's getMarketSavingsSummary
// call) - only renders when there's genuinely something to compare
// (compared_count > 0) and MK comes out ahead on average
// (avg_savings_pct > 0). Doesn't render a "we're more expensive" version
// of itself - that's an honest number too, just not one this teaser
// exists to broadcast.
function MarketSavingsTeaser({ marketSavings }) {
  if (!marketSavings || marketSavings.compared_count === 0 || marketSavings.avg_savings_pct == null || marketSavings.avg_savings_pct <= 0) {
    return null;
  }
  return (
    <div
      className="card card-pad"
      style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, borderColor: "var(--teal)", background: "var(--teal-tint)" }}
    >
      <div style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--teal)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        <TrendingDown size={16} strokeWidth={2.25} />
      </div>
      <div style={{ fontSize: 12.5, color: "var(--charcoal)" }}>
        You&apos;re paying <strong>{marketSavings.avg_savings_pct}% less</strong> on average than nearby stores, across {marketSavings.compared_count} compared product{marketSavings.compared_count === 1 ? "" : "s"}.
      </div>
    </div>
  );
}

export default function DashboardContent({
  user,
  rewards,
  orders,
  wishlist,
  watches,
  buyAgainProducts,
  avgOrderValue,
  newProducts,
  priceDropProducts = [],
  trendingProducts = [],
  marketSavings = null,
  closeWatchProducts = [],
}) {
  const { addItem } = useCart();
  const quickAdd = (product) => addItem(product.id).catch(() => {});

  const tier = rewards?.tier;
  const recentOrder = orders[0] ?? null;
  const memberSince = user.created_at ? new Date(user.created_at).toLocaleDateString("en-CA", { month: "short", year: "numeric" }) : "—";

  return (
    <div style={{ minWidth: 0 }}>
      {/* Membership banner + stat tiles, side by side like the mockup.
          Same grid as the body below so the stat tiles line up to the exact
          width of the Recent Order card underneath them. */}
      <div className="dashboard-body-grid" style={{ gap: 16, alignItems: "stretch", marginBottom: 18 }}>
        <div className="surface-teal membership-banner" style={{ position: "relative", overflow: "hidden", borderRadius: "var(--radius-xl)", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "var(--shadow-md)" }}>
          {/* Decorative accents only — no data behind these, purely visual.
              A translucent white overlay reads against the teal gradient
              the way the design reference's circle does; the previous
              var(--blue-bg) fill (a very pale blue) at 0.4 opacity was
              close to invisible against a saturated teal background. */}
          <div style={{ position: "absolute", right: -10, top: -30, width: 220, height: 220, borderRadius: "50% 4% 50% 50%", background: "rgba(255,255,255,0.16)", pointerEvents: "none" }} />
          <span style={{ position: "absolute", right: 130, top: 8, width: 14, height: 14, borderRadius: "50%", background: "var(--amber)", opacity: 0.8, pointerEvents: "none" }} />
          <span style={{ position: "absolute", right: 60, top: 66, width: 8, height: 8, borderRadius: "50%", background: "var(--amber)", opacity: 0.7, pointerEvents: "none" }} />
          <span style={{ position: "absolute", right: 20, top: 96, width: 10, height: 10, borderRadius: "50%", background: "var(--amber)", opacity: 0.6, pointerEvents: "none" }} />
          <div className="membership-left" style={{ flex: "1 1 auto", minWidth: 0, position: "relative" }}>
            <div className="eyebrow eyebrow-on-dark" style={{ marginBottom: 6 }}>Your membership</div>
            <div className="membership-tier-name" style={{ fontSize: 23, fontWeight: 800, marginBottom: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fff" }}>
              {tier?.icon} {tier?.name} Member
            </div>
            {!tier?.is_max_tier && (
              <>
                <div style={{ fontSize: 13, color: "#eaf9f6", fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
                  {tier?.pct}% to {tier?.next_name}
                  <Info size={12} strokeWidth={2.5} style={{ opacity: 0.85 }} title={`${tier?.pct}% of the points needed to reach ${tier?.next_name}`} />
                </div>
                <div style={{ width: 230, maxWidth: "100%", height: 10, background: "rgba(255,255,255,0.28)", borderRadius: "var(--radius-pill)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${tier?.pct}%`, background: "var(--route-blue)" }} />
                </div>
                <div style={{ fontSize: 12, color: "#eaf9f6", opacity: 0.85, marginTop: 8 }}>
                  {tier?.to_next} more points to unlock exclusive benefits.
                </div>
              </>
            )}
          </div>
          {/* Matches the mobile app's home_screen.dart _MembershipBanner
              white sub-card: a fixed-width column (not a wide row with the
              button beside the text) with "View Rewards" as a full-width
              button pinned to the card's own bottom, not the text's side. */}
          <div
            className="card membership-points-card"
            style={{ padding: 12, flex: "none", border: "none", borderRadius: 14, position: "relative", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column" }}
          >
            <div style={{ fontSize: 12, color: "var(--dark-gray)", fontWeight: 600, marginBottom: 3 }}>Your Points</div>
            <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1, color: "var(--deep-navy)" }}>
              {rewards?.points_balance ?? 0} <span style={{ fontSize: 12, fontWeight: 600, color: "var(--dark-gray)" }}>pts</span>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--dark-gray)", marginTop: 3, marginBottom: 10 }}>${rewards?.points_value ?? "0"} value</div>
            <Link
              href="/account/rewards"
              className="btn btn-sm"
              style={{ width: "100%", textAlign: "center", whiteSpace: "nowrap", padding: "6px 8px", fontSize: 11, background: "var(--route-blue)", color: "#fff" }}
            >
              View Rewards
            </Link>
          </div>
        </div>

        {/* Stat tiles — 4 real metrics, one shared card matching the banner's
            height. Icon/color per position matches the mockup (Orders =
            blue cart, Member since = teal flower, solid-colored icon
            circles with white glyphs); "Avg order value" uses a price tag
            rather than the mockup's heart there, which would be confusing
            reused as a stat icon when Heart already means "wishlist"
            everywhere else in this app. */}
        <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-around", gap: 6, padding: "16px 12px" }}>
          <StatTile icon={ShoppingCart} label="Orders" value={orders.length} bg="var(--blue)" fg="#fff" />
          <StatTile icon={Tag} label="Average Basket" value={orders.length > 0 ? formatCurrency(avgOrderValue) : "—"} bg="var(--red)" fg="#fff" />
          <StatTile icon={Bell} label="Active Watches" value={watches.length} bg="var(--purple)" fg="#fff" />
          <StatTile icon={Flower2} label="Member Since" value={memberSince} bg="var(--teal)" fg="#fff" />
        </div>
      </div>

      {/* Two-column body: content (rail + Purchase Insights/Favorites side
          by side) on the left, Recent order + Price Alerts stacked on the
          right - matches the mockup's actual column grouping. */}
      <div className="dashboard-body-grid" style={{ gap: 16 }}>
        <div className="dashboard-main-col" style={{ minWidth: 0 }}>
          <MarketSavingsTeaser marketSavings={marketSavings} />
          {orders.length === 0 ? (
            <NewAccountRail newProducts={newProducts} onQuickAdd={quickAdd} />
          ) : (
            <ProductRail title="Buy again" products={buyAgainProducts} onQuickAdd={quickAdd} viewAllHref="/account/orders" compact />
          )}
          <ProductRail title="Trending this week" products={trendingProducts} onQuickAdd={quickAdd} viewAllHref="/products?sort=trending" compact />
          <ProductRail title="Price drops" products={priceDropProducts} onQuickAdd={quickAdd} viewAllHref="/products?sort=price_drop" compact />
          <ProductRail title="Close to your price alert" products={closeWatchProducts} onQuickAdd={quickAdd} viewAllHref="/account/watches" compact />
          <div className="dashboard-lower-grid" style={{ gap: 20, marginBottom: 20 }}>
            <PurchaseInsights orders={orders} />
            <FavoritesCard wishlist={wishlist} onQuickAdd={quickAdd} />
          </div>
          {/* Lives at the end of the main column, not the side column with
              Recent order - the side column reorders above the main column
              on mobile (see globals.css), which would otherwise pull Price
              Alerts straight up under Recent order instead of leaving it at
              the bottom like the mobile app's own home screen. */}
          <WatchesCard watches={watches} />
        </div>

        <div className="dashboard-side-col" style={{ minWidth: 0 }}>
          {orders.length === 0 && <NewAccountSideCard />}
          {recentOrder && (
            <div className="card card-pad">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Recent order</div>
              <div style={{ fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                <Package size={16} strokeWidth={2.25} color="var(--teal)" />
                {recentOrder.order_number}
              </div>
              <div style={{ fontSize: 13, color: "var(--dark-gray)", marginTop: 2 }}>{recentOrder.status_label}</div>
              <TimelineStepper timeline={recentOrder.timeline} />
              <Link href="/account/orders" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5, fontWeight: 700, color: "var(--route-blue)", marginTop: 14 }}>
                Track order <ArrowRight size={13} strokeWidth={2.5} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
