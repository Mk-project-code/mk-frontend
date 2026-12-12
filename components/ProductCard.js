import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { X, Heart } from "lucide-react";
import ProductImage from "@/components/ProductImage";
import { stockMeta, badgeFor, productBadges, variantSortValue, truncatePotency } from "@/lib/productDisplay";
import { useAuth } from "@/lib/AuthContext";
import { useWishlist } from "@/lib/WishlistContext";
import { formatCurrency } from "@/lib/utils";

// Matches ProductCard.dc.html exactly: a colored initial-letter tile (not a
// photo), an optional new/price-drop badge, a stock dot + label, and a
// quick-add button — not the generic photo card this used to be. Extended
// with a wishlist heart, a compact THC/CBD line, and size-variant chips
// (hibuddy.ca-style) for products with sibling package sizes.

// NOT "0/0 means absent" in general - a real CBD-isolate product (e.g. a
// CBD-only softgel in Extracts) can legitimately be 0% THC, so 0/0 is a
// genuine reading there. It's only Accessories where 0/0 is the source's
// way of saying "not applicable" (see the isAccessory check below, which
// is what actually hides it for that category, not this function).
function fmtRange(min, max, unit) {
  if (min == null || max == null) return null;
  return min === max ? `${min}${unit}` : `${min}-${max}${unit}`;
}

export default function ProductCard({
  product,
  badge,
  compare = false,
  compareChecked = false,
  onToggleCompare,
  showRemove = false,
  onRemove,
  onQuickAdd,
  // Hides the stock-status row and size-variant chips - used only by the
  // dashboard's rails (DashboardContent.js) to match dashboard.jpeg's
  // leaner card. Everywhere else (search, product grid, wishlist, compare)
  // keeps showing both, since they're genuinely useful there.
  compact = false,
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { wishlistedIds, pendingIds, toggle } = useWishlist();

  // null = showing `product` itself; otherwise a sibling from
  // product.variant_options the shopper picked via the size chips below.
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const variants = product.variant_options || [];
  const selected = selectedVariantId != null ? variants.find((v) => v.id === selectedVariantId) : null;
  const displayed = selected || product;

  const stockInfo = stockMeta(product); // stock is only known for `product` itself, not unfetched siblings
  // Real, staff-assigned badges ("New"/"Featured"/...) take priority; the
  // caller-supplied `badge` prop is a fallback for the rare case a page
  // wants to show a badge not backed by product.badges yet.
  const realBadges = productBadges(product);
  const fallbackBadge = badgeFor(badge);
  const badges = realBadges.length > 0 ? realBadges : fallbackBadge ? [fallbackBadge] : [];
  const isQuarantined = !!displayed.is_delisted;
  const hasPrice = displayed.retail_price_cad != null;
  // The backend now rejects an out-of-stock add too (routers/cart.py's
  // _check_purchasable) - only gate on it when `displayed` is really
  // `product` itself, matching stockInfo's own "stock is only known for
  // product itself" caveat above (a selected sibling variant's real stock
  // isn't known here, so it stays purchasable rather than guessed at).
  const isOutOfStock = !selected && stockInfo.label === "Out of stock";
  const addDisabled = isQuarantined || !hasPrice || isOutOfStock;
  let addLabel = "Not priced yet";
  if (isQuarantined) addLabel = "Unavailable";
  else if (isOutOfStock) addLabel = "Out of stock";
  else if (hasPrice) addLabel = "Add";
  const isWishlisted = wishlistedIds.has(product.id);
  const wishlistPending = pendingIds.has(product.id);

  // Accessories (grinders, papers, batteries, storage...) aren't cannabis
  // products - never show a THC/CBD line for them even if a stray non-zero
  // value ever slips into the data (see fmtRange's 0/0 handling above for
  // the common case).
  const isAccessory = product.category === "Accessories";
  const thcLabel = isAccessory ? null : fmtRange(truncatePotency(displayed.thc_min), truncatePotency(displayed.thc_max), "%");
  const cbdLabel = isAccessory ? null : fmtRange(truncatePotency(displayed.cbd_min), truncatePotency(displayed.cbd_max), "%");

  function handleWishlistClick(e) {
    e.preventDefault();
    if (!user) {
      router.push(`/account/login?returnTo=${encodeURIComponent(router.asPath)}`);
      return;
    }
    toggle(product.id).catch(() => {});
  }

  const detailHref = `/products/${displayed.id}`;
  const compactSizeLine = [displayed.size, product.sub_category || product.category].filter(Boolean).join(" ");

  return (
    <div className={`card card-interactive${compact ? "" : " product-card"}`} style={{ padding: compact ? 8 : 12, display: "flex", flexDirection: "column", gap: compact ? 4 : 8, height: "100%", position: "relative" }}>
      {badges.length > 0 && (
        <div style={{ position: "absolute", top: 10, left: 10, zIndex: 1, display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
          {badges.map((b) => (
            <span
              key={b.text}
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                padding: "3px 8px",
                borderRadius: "var(--radius-pill)",
                background: b.bg,
                color: b.color,
                whiteSpace: "nowrap",
              }}
            >
              {b.text}
            </span>
          ))}
        </div>
      )}

      {/* Full card only: wishlist heart floats top-right over the photo. The
          compact (dashboard rail) card shows its heart in the bottom row's
          far corner instead - see below. */}
      {!compact && (
        <button
          onClick={handleWishlistClick}
          disabled={wishlistPending}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={isWishlisted}
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 26,
            height: 26,
            borderRadius: "50%",
            border: "none",
            background: "rgba(255,255,255,0.9)",
            cursor: "pointer",
            boxShadow: "var(--shadow-xs)",
          }}
        >
          <Heart size={14} strokeWidth={2.25} fill={isWishlisted ? "var(--red)" : "none"} color={isWishlisted ? "var(--red)" : "var(--dark-gray)"} />
        </button>
      )}

      <Link href={detailHref} style={{ cursor: "pointer", display: "block" }}>
        <ProductImage product={product} style={{ width: "100%", aspectRatio: compact ? "1.4" : "1" }} />
      </Link>
      <Link href={detailHref} style={{ cursor: "pointer", flex: compact ? "none" : 1 }}>
        <div style={{ fontSize: compact ? 10 : 11, color: "var(--dark-gray)", fontWeight: 600 }}>{product.brand}</div>
        <div style={{ fontSize: compact ? 12.5 : 13.5, fontWeight: 700, lineHeight: 1.3, margin: "2px 0", color: "var(--charcoal)" }}>
          {product.product_name}
        </div>
        {!compact && <div style={{ fontSize: 11.5, color: "var(--dark-gray)" }}>{displayed.size}</div>}
      </Link>

      {displayed.plant_type && (
        <div style={{ overflow: "hidden" }}>
          <span style={{ fontSize: compact ? 9.5 : 10.5, fontWeight: 700, padding: compact ? "2px 7px" : "2px 9px", borderRadius: "var(--radius-pill)", background: "var(--teal-tint)", color: "var(--teal-700)", whiteSpace: "nowrap" }}>
            {displayed.plant_type}
          </span>
        </div>
      )}
      {thcLabel && (
        <div style={{ fontSize: compact ? 10 : 11, color: "var(--dark-gray)", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          THC {thcLabel}
        </div>
      )}
      {cbdLabel && (
        <div style={{ fontSize: compact ? 10 : 11, color: "var(--dark-gray)", fontWeight: 600 }}>CBD {cbdLabel}</div>
      )}

      {compact && compactSizeLine && (
        <div style={{ fontSize: 11, color: "var(--dark-gray)" }}>{compactSizeLine}</div>
      )}

      {!compact && variants.length > 0 && (
        <div style={{ display: "flex", flexWrap: "nowrap", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
          {[{ id: product.id, size: product.size, net_weight: product.net_weight }, ...variants]
            .sort((a, b) => variantSortValue(a) - variantSortValue(b))
            .map((v) => {
              const isActive = v.id === displayed.id;
              return (
                <button
                  key={v.id}
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedVariantId(v.id === product.id ? null : v.id);
                  }}
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: "var(--radius-pill)",
                    border: `1px solid ${isActive ? "var(--teal)" : "var(--light-gray)"}`,
                    background: isActive ? "var(--teal-tint)" : "transparent",
                    color: isActive ? "var(--teal-700)" : "var(--dark-gray)",
                    cursor: "pointer",
                    flex: "none",
                  }}
                >
                  {v.size || "—"}
                </button>
              );
            })}
        </div>
      )}

      {!compact && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: stockInfo.color, flex: "none" }} />
          {/* Text stays a fixed dark neutral, not stockInfo.color - 3 of 4
              stock colors fail WCAG AA as text (measured 3.0-3.4:1 on
              white); the color-coded dot above still carries that signal,
              same "text is the primary signal, color is secondary" pattern
              already used for PurchaseInsights' category legend. */}
          <span style={{ fontSize: 11, color: "var(--dark-gray)", fontWeight: 600 }}>{stockInfo.label}</span>
        </div>
      )}

      {compact ? (
        <div style={{ marginTop: "auto" }}>
          <div style={{ fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {hasPrice ? formatCurrency(displayed.retail_price_cad) : "—"}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <button
              onClick={(e) => {
                e.preventDefault();
                if (!addDisabled) onQuickAdd?.(displayed);
              }}
              disabled={addDisabled}
              style={{
                background: addDisabled ? "var(--light-gray)" : "var(--blue-bg)",
                color: addDisabled ? "var(--dark-gray)" : "var(--route-blue)",
                border: "none",
                borderRadius: "var(--radius-xs)",
                padding: "6px 12px",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: addDisabled ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {addLabel === "Add" ? "Add to Cart" : addLabel}
            </button>
            <button
              onClick={handleWishlistClick}
              aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={isWishlisted}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 26,
                height: 26,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                flex: "none",
              }}
            >
              <Heart size={15} strokeWidth={2.25} fill={isWishlisted ? "var(--red)" : "none"} color={isWishlisted ? "var(--red)" : "var(--dark-gray)"} />
            </button>
          </div>
        </div>
      ) : (
        <div className="product-card-buy-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 17, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {hasPrice ? formatCurrency(displayed.retail_price_cad) : "—"}
          </div>
          <button
            className="product-card-add-btn"
            onClick={(e) => {
              e.preventDefault();
              if (!addDisabled) onQuickAdd?.(displayed);
            }}
            disabled={addDisabled}
            style={{
              background: addDisabled ? "var(--light-gray)" : "var(--teal)",
              color: addDisabled ? "var(--dark-gray)" : "#fff",
              border: "none",
              borderRadius: "var(--radius-xs)",
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              cursor: addDisabled ? "not-allowed" : "pointer",
            }}
          >
            {addLabel}
          </button>
        </div>
      )}

      {compare && (
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--dark-gray)", cursor: "pointer" }}>
          <input type="checkbox" checked={compareChecked} onChange={() => onToggleCompare?.(product)} />
          Compare
        </label>
      )}

      {showRemove && (
        <button
          onClick={() => onRemove?.(product)}
          className="btn-ghost"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            border: "none",
            background: "transparent",
            fontSize: 11.5,
            fontWeight: 600,
            color: "var(--red)",
            cursor: "pointer",
            padding: "4px 0",
          }}
        >
          <X size={12} strokeWidth={2.5} />
          Remove
        </button>
      )}
    </div>
  );
}
