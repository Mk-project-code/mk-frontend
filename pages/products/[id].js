import Head from "next/head";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { ChevronRight, Minus, Plus, Heart, GitCompare, Bell, Check, Star } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import CompetitorStoreTable from "@/components/CompetitorStoreTable";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getProduct, getProductMarket, listProducts } from "@/lib/api";
import { getWatches, getProductReviews } from "@/lib/accountData";
import { getStoreFromRequestCookies, STORES } from "@/lib/stores";
import { getLocationFromRequestCookies, haversineKm } from "@/lib/location";
import { stockMeta, sanitizeDescriptionHtml, variantSortValue, truncatePotency } from "@/lib/productDisplay";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/lib/CartContext";
import { useCompare } from "@/lib/CompareContext";
import { useAuth } from "@/lib/AuthContext";
import { useWishlist } from "@/lib/WishlistContext";
import { useToast } from "@/lib/ToastContext";

// Leaflet needs `window` - load client-only, same as admin/market.js.
const CompetitorMap = dynamic(() => import("@/components/CompetitorMap"), {
  ssr: false,
  loading: () => <div style={{ height: 320, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-gray)", fontSize: 13 }}>Loading map…</div>,
});

// Matches MontKailash.dc.html's isProduct block (lines ~406-489): a colored
// initial tile (not a photo), price + unit price, stock, a "Current
// {store} lot" pill, qty stepper + add-to-cart, cannabinoids/terpenes and
// ingredients cards, then similar-products and accessories rails.
//
// "Price market — this exact package" is real now: scraper-service/sources/
// competitor_pricing.py scrapes real competitor prices and links them to
// this product via product_id (GET /products/{id}/market), so the table
// below is genuine store/price data, not fabricated - it's just often
// empty, since most competitor listings don't confidently match a product
// yet (free-text name/brand matching against a different retailer's
// listing, no shared id). Still left out, for the same reason as before:
// "Compare nearby stores" (a bigger feature - distance-aware store search -
// not just a data source).

function FactRow({ label, value }) {
  if (value == null || value === "") return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, padding: "8px 0", borderBottom: "1px solid var(--light-gray)" }}>
      <span style={{ color: "var(--dark-gray)", flexShrink: 0 }}>{label}</span>
      {/* Flex items don't shrink below their content's intrinsic width by
          default - a long, space-less value (e.g. a comma-separated
          terpene list with no room to break) refused to shrink and pushed
          this row, its card, and the whole page wider than the viewport on
          phones. minWidth: 0 lets it shrink; overflowWrap lets it actually
          wrap instead of just clipping. */}
      <span style={{ fontWeight: 700, textAlign: "right", minWidth: 0, overflowWrap: "break-word" }}>{value}</span>
    </div>
  );
}

const EMPTY_REVIEWS = { average_rating: null, review_count: 0, can_review: false, reviews: [] };

function StarRow({ rating, size = 13 }) {
  return (
    <div style={{ display: "flex", gap: 1 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} fill={n <= rating ? "var(--amber)" : "none"} color="var(--amber)" />
      ))}
    </div>
  );
}

export default function ProductDetail({ product, similarProducts, accessoryProducts, market, reviews, storeShort, location, initialWatched, error }) {
  const { addItem } = useCart();
  const { compareIds, toggleCompare } = useCompare();
  const { user } = useAuth();
  const { wishlistedIds, pendingIds: wishlistPendingIds, toggle: toggleWishlist } = useWishlist();
  const { showToast } = useToast();
  const [qty, setQty] = useState(1);
  const [marketView, setMarketView] = useState("table"); // "table" | "map"
  const [selectedStoreKey, setSelectedStoreKey] = useState(null);

  const [reviewsState, setReviewsState] = useState(reviews || EMPTY_REVIEWS);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  async function submitReview(e) {
    e.preventDefault();
    if (!reviewBody.trim()) return;
    setReviewSubmitting(true);
    try {
      const res = await fetch(`/api/reviews/${product.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rating: reviewRating, title: reviewTitle.trim() || null, body: reviewBody.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't submit your review.", { variant: "error" });
        return;
      }
      const newReview = await res.json();
      // Shown immediately, no "pending" state - see mk-backend's
      // ProductReview docstring: the customer sees this exactly like any
      // other published review, not as awaiting approval.
      setReviewsState((prev) => ({ ...prev, can_review: false, reviews: [newReview, ...prev.reviews] }));
      setShowReviewForm(false);
      setReviewTitle("");
      setReviewBody("");
      setReviewRating(5);
      showToast("Thanks for your review!", { variant: "success" });
    } finally {
      setReviewSubmitting(false);
    }
  }
  const saved = product ? wishlistedIds.has(product.id) : false;
  const savePending = product ? wishlistPendingIds.has(product.id) : false;

  function toggleSave() {
    if (!user) {
      window.location.href = `/account/login?returnTo=${encodeURIComponent(`/products/${product.id}`)}`;
      return;
    }
    toggleWishlist(product.id).catch(() => {});
  }

  // Seeded from getServerSideProps' getWatches lookup below, rather than
  // always starting false - previously this ignored whether the signed-in
  // customer already had a watch on this product, so the button showed
  // "Watch price" (not "Watching") every time they revisited, even for a
  // product they were already watching.
  const [watched, setWatched] = useState(!!initialWatched);
  const [watchPending, setWatchPending] = useState(false);

  async function toggleWatch() {
    if (!user) {
      window.location.href = "/account/login";
      return;
    }
    if (watched || watchPending) return; // no watch id known client-side to delete; manage from /account/watches instead
    setWatchPending(true);
    try {
      const res = await fetch("/api/watches", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product_id: product.id }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't create that price watch.", { variant: "error" });
        return;
      }
      setWatched(true);
    } finally {
      setWatchPending(false);
    }
  }

  if (error || !product) {
    return (
      <>
        <Navbar title="Product" />
        <main id="main-content" className="container" style={{ padding: "var(--space-8) var(--space-4)" }}>
          <h1>Product not found</h1>
        </main>
        <Footer />
      </>
    );
  }

  const stockInfo = stockMeta(product);
  const isQuarantined = !!product.is_delisted;
  const hasPrice = product.retail_price_cad != null;
  // The backend now rejects an out-of-stock add-to-cart too (routers/cart.py's
  // _check_purchasable) - this just keeps the button from being clickable
  // right next to the "Out of stock" dot/label above it, which was
  // previously misleading (fully clickable, silently rejected).
  const isOutOfStock = stockInfo.label === "Out of stock";
  const unitPrice =
    hasPrice && product.net_weight ? (Number(product.retail_price_cad) / Number(product.net_weight)).toFixed(2) : null;
  const total = hasPrice ? (Number(product.retail_price_cad) * qty).toFixed(2) : null;
  let addToCartLabel = "Not priced yet";
  if (isQuarantined) addToCartLabel = "Unavailable · recalled";
  else if (isOutOfStock) addToCartLabel = "Out of stock";
  else if (hasPrice) addToCartLabel = `Add to cart · $${total}`;

  // Only a real selector if there's more than one live, sized option -
  // delisted variants aren't purchasable, and a null size has nothing
  // meaningful to show (was rendering as a bare "—" chip).
  const sizedVariants = [product, ...(product.variant_options ?? []).filter((v) => !v.is_delisted)].filter((v) => v.size);

  // Real distance from the customer to the current store, same haversine
  // math the backend uses for competitor offers - not assumed to be 0.
  const currentStore = STORES.find((s) => s.short === storeShort);
  const storeDistanceKm =
    location.lat != null && location.lng != null && currentStore
      ? Math.round(haversineKm(location.lat, location.lng, currentStore.latitude, currentStore.longitude) * 10) / 10
      : null;

  // Nearest 3 real competitor offers (see market.offers' docstring - honest,
  // often-empty scraped data), sorted by distance so this card reads like a
  // "who's closest" list rather than market.offers' price-sorted order.
  const nearbyOffers = market?.offers
    ? [...market.offers].sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity)).slice(0, 3)
    : [];
  const freshestScrapedAt = nearbyOffers.reduce((latest, o) => (!latest || new Date(o.scraped_at) > new Date(latest) ? o.scraped_at : latest), null);

  return (
    <>
      <Head>
        <title>{product.product_name} | MontKailash</title>
      </Head>
      <Navbar title={product.product_name} />
      <main id="main-content" className="container" style={{ padding: "24px var(--space-4) 70px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--dark-gray)", marginBottom: 18, flexWrap: "wrap" }}>
          <Link href="/">Home</Link>
          <ChevronRight size={12} strokeWidth={2.5} />
          <Link href="/products">Shop</Link>
          <ChevronRight size={12} strokeWidth={2.5} />
          <span>{product.category}</span>
          <ChevronRight size={12} strokeWidth={2.5} />
          <span style={{ color: "var(--charcoal)", fontWeight: 600 }}>{product.product_name}</span>
        </div>

        <div className="content-rail-grid" style={{ gap: 24, marginBottom: 36, alignItems: "start" }}>
          <div className="card card-pad grid-2-col" style={{ gap: 36, alignItems: "start" }}>
            <ProductImage
              product={product}
              className="card"
              radius="var(--radius-lg)"
              fontSize={44}
              imgSizes="(max-width: 900px) 100vw, 50vw"
              style={{ width: "100%", border: "none", boxShadow: "none" }}
            />

            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", fontWeight: 600 }}>
                {product.brand} · {product.category}
              </div>
              <h1 className="page-heading-mobile-dup" style={{ fontSize: 28, fontWeight: 800, margin: "6px 0 4px", color: "var(--deep-navy)" }}>{product.product_name}</h1>
              <div style={{ fontSize: 13, color: "var(--dark-gray)", marginBottom: 16 }}>
                {product.plant_type ? `Producer-declared ${product.plant_type} · ` : ""}
                {product.size}
              </div>

              {sizedVariants.length > 1 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 18 }}>
                  {sizedVariants
                    .sort((a, b) => variantSortValue(a) - variantSortValue(b))
                    .map((v) => {
                      const isActive = v.id === product.id;
                      const chipStyle = {
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "5px 12px",
                        borderRadius: "var(--radius-pill)",
                        border: `1px solid ${isActive ? "var(--teal)" : "var(--light-gray)"}`,
                        background: isActive ? "var(--teal-tint)" : "#fff",
                        color: isActive ? "var(--teal-700)" : "var(--charcoal)",
                        cursor: isActive ? "default" : "pointer",
                      };
                      return isActive ? (
                        <span key={v.id} style={chipStyle}>
                          {v.size}
                        </span>
                      ) : (
                        <Link key={v.id} href={`/products/${v.id}`} style={chipStyle}>
                          {v.size}
                        </Link>
                      );
                    })}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 6 }}>
                <div style={{ fontSize: 32, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {hasPrice ? formatCurrency(product.retail_price_cad) : "Not priced yet"}
                </div>
                {unitPrice && <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>${unitPrice}/g</div>}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: stockInfo.color }} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>{stockInfo.label}</span>
              </div>

              <div className="chip chip-instock" style={{ marginBottom: 20 }}>
                Current {storeShort} lot
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--light-gray)", borderRadius: "var(--radius-control)" }}>
                  <button
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    style={{ display: "flex", alignItems: "center", border: "none", background: "none", padding: "9px 14px", cursor: "pointer", color: "var(--charcoal)" }}
                  >
                    <Minus size={14} strokeWidth={2.5} />
                  </button>
                  <div style={{ padding: "0 12px", fontSize: 14, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{qty}</div>
                  <button
                    onClick={() => setQty((q) => q + 1)}
                    aria-label="Increase quantity"
                    style={{ display: "flex", alignItems: "center", border: "none", background: "none", padding: "9px 14px", cursor: "pointer", color: "var(--charcoal)" }}
                  >
                    <Plus size={14} strokeWidth={2.5} />
                  </button>
                </div>
                <button
                  onClick={() => addItem(product.id, qty).catch(() => {})}
                  disabled={isQuarantined || !hasPrice || isOutOfStock}
                  className="btn btn-primary btn-sm"
                  style={{
                    flex: 1,
                    minWidth: 150,
                    background: isQuarantined || !hasPrice || isOutOfStock ? "var(--muted-gray)" : "var(--teal)",
                  }}
                >
                  {addToCartLabel}
                </button>
              </div>

              <div style={{ display: "flex", gap: 18, fontSize: 13, color: "var(--dark-gray)", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={toggleSave}
                  disabled={savePending}
                  aria-pressed={saved}
                  aria-label={saved ? "Remove from saved" : "Save"}
                  style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600, color: saved ? "var(--red)" : "var(--dark-gray)", background: "none", border: "none", padding: 0, font: "inherit" }}
                >
                  <Heart size={14} strokeWidth={2.25} fill={saved ? "var(--red)" : "none"} />
                  {saved ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(product.id)}
                  aria-pressed={compareIds.includes(product.id)}
                  aria-label={compareIds.includes(product.id) ? "Remove from compare" : "Add to compare"}
                  style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600, color: "inherit", background: "none", border: "none", padding: 0, font: "inherit" }}
                >
                  {compareIds.includes(product.id) ? <Check size={14} strokeWidth={2.5} color="var(--teal)" /> : <GitCompare size={14} strokeWidth={2.25} />}
                  {compareIds.includes(product.id) ? "Added to compare" : "Compare"}
                </button>
                <button
                  type="button"
                  onClick={toggleWatch}
                  disabled={watchPending}
                  aria-pressed={watched}
                  aria-label={watched ? "Watching price" : "Watch price"}
                  style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600, color: "var(--teal)", background: "none", border: "none", padding: 0, font: "inherit" }}
                >
                  <Bell size={14} strokeWidth={2.25} fill={watched ? "var(--teal)" : "none"} />
                  {watched ? "Watching" : "Watch price"}
                </button>
              </div>
            </div>
          </div>

          <div className="card card-pad price-compare-card" style={{ position: "sticky", top: 20 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 15 }}>Verified price comparison</h2>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "8px 0", borderBottom: "1px solid var(--light-gray)" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>MontKailash {storeShort}</div>
                  <div style={{ fontSize: 11, color: "var(--muted-gray)" }}>{storeDistanceKm != null ? `${storeDistanceKm} km` : "Current store"}</div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{hasPrice ? formatCurrency(product.retail_price_cad) : "Not priced yet"}</div>
              </div>
              {nearbyOffers.map((offer, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    padding: "8px 0",
                    borderBottom: i === nearbyOffers.length - 1 ? "none" : "1px solid var(--light-gray)",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{offer.store.name}</div>
                    <div style={{ fontSize: 11, color: "var(--muted-gray)" }}>{offer.distance_km != null ? `${offer.distance_km} km` : offer.store.city || "—"}</div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{formatCurrency(offer.price)}</div>
                </div>
              ))}
            </div>
            {freshestScrapedAt && (
              <p style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 12, marginBottom: 0 }}>
                Best verified price found · as of {new Date(freshestScrapedAt).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })}
              </p>
            )}
          </div>
        </div>

        <div className="grid-3-col" style={{ gap: 20, marginBottom: 28 }}>
          {/* Accessories (grinders, papers, batteries, storage...) aren't
              cannabis products - the OCS catalogue import encodes their
              "not applicable" THC/CBD as a literal 0/0 rather than blank,
              so this whole card is skipped for them instead of showing a
              meaningless "THC 0-0%" row. */}
          {product.category !== "Accessories" && (
            <div className="card card-pad">
              <h2 style={{ marginBottom: 12 }}>Cannabinoids &amp; terpenes</h2>
              {/* 0/0 is a genuine reading for some categories (e.g. a
                  CBD-isolate product in Extracts is legitimately 0% THC) -
                  only Accessories (excluded above) treats it as "not
                  applicable" rather than a real measurement. */}
              <FactRow label="THC range" value={product.thc_min != null && product.thc_max != null ? `${truncatePotency(product.thc_min)}-${truncatePotency(product.thc_max)}%` : null} />
              <FactRow label="CBD range" value={product.cbd_min != null && product.cbd_max != null ? `${truncatePotency(product.cbd_min)}-${truncatePotency(product.cbd_max)}%` : null} />
              <FactRow label="Reported terpene" value={product.terpenes} />
              <FactRow label="Net weight" value={product.net_weight} />
            </div>
          )}
          <div className="card card-pad">
            <h2 style={{ marginBottom: 12 }}>Description &amp; source</h2>
            {/* The OCS catalogue's description columns carry real (if
                occasionally malformed) markup - <p>/<br>/<strong>/<ul> -
                rather than plain text; sanitizeDescriptionHtml (see
                lib/productDisplay.js) is what makes that render as actual
                formatting instead of literal "<br>" on the page, while
                stripping anything outside a small safe allowlist since
                this is supplier data, not content this app authored. */}
            {product.long_description || product.short_description ? (
              <div
                className="product-description"
                style={{ fontSize: 13, color: "var(--dark-gray)", lineHeight: 1.6 }}
                dangerouslySetInnerHTML={{ __html: sanitizeDescriptionHtml(product.long_description || product.short_description) }}
              />
            ) : (
              <p style={{ fontSize: 13, color: "var(--dark-gray)", lineHeight: 1.6, margin: 0 }}>No description available.</p>
            )}
          </div>
          <div className="card card-pad">
            <h2 style={{ marginBottom: 12 }}>Product facts</h2>
            <FactRow label="Format" value={product.sub_category || product.category} />
            <FactRow label="Size" value={product.size} />
            <FactRow label="OCS SKU" value={product.ocs_item_number} />
          </div>
        </div>

        <div className="card card-pad" style={{ marginBottom: 28 }}>
          <div className="section-heading">
            <h2 style={{ margin: 0 }}>Reviews</h2>
            {reviewsState.review_count > 0 && (
              <span style={{ fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                <StarRow rating={Math.round(reviewsState.average_rating)} size={14} />
                {reviewsState.average_rating}
                <span style={{ fontWeight: 500, color: "var(--dark-gray)" }}>({reviewsState.review_count})</span>
              </span>
            )}
          </div>

          {/* Verified-purchase gated - can_review only comes back true from
              GET /products/{id}/reviews when this customer has a real
              delivered/picked-up order for this product and hasn't already
              reviewed it (see mk-backend's _eligible_order_item_for_review). */}
          {reviewsState.can_review && !showReviewForm && (
            <button onClick={() => setShowReviewForm(true)} className="btn btn-secondary btn-sm" style={{ marginBottom: 16 }}>
              Write a review
            </button>
          )}

          {showReviewForm && (
            <form onSubmit={submitReview} style={{ marginBottom: 20, padding: 16, background: "var(--cream)", borderRadius: "var(--radius-md)" }}>
              <div style={{ display: "flex", gap: 4, marginBottom: 10 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    aria-label={`${n} star${n === 1 ? "" : "s"}`}
                    style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}
                  >
                    <Star size={22} fill={n <= reviewRating ? "var(--amber)" : "none"} color="var(--amber)" />
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Title (optional)"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                className="input"
                style={{ marginBottom: 8, width: "100%" }}
              />
              <textarea
                placeholder="Share your experience with this product…"
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                required
                rows={3}
                className="input"
                style={{ width: "100%", marginBottom: 10, resize: "vertical" }}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" disabled={reviewSubmitting || !reviewBody.trim()} className="btn btn-primary btn-sm">
                  {reviewSubmitting ? "Submitting…" : "Submit review"}
                </button>
                <button type="button" onClick={() => setShowReviewForm(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {reviewsState.reviews.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: 0 }}>
              No reviews yet{reviewsState.can_review ? " — be the first to share your experience." : "."}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {reviewsState.reviews.map((r) => (
                <div key={r.id} style={{ borderBottom: "1px solid var(--light-gray)", paddingBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                    <StarRow rating={r.rating} />
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{r.reviewer_name}</span>
                    <span style={{ fontSize: 11, color: "var(--muted-gray)" }}>
                      · {new Date(r.created_at).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" })}
                    </span>
                  </div>
                  {r.title && <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>{r.title}</div>}
                  <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: 0, lineHeight: 1.5 }}>{r.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {market?.offers?.length > 0 && (
          <div className="card card-pad" style={{ marginBottom: 28 }}>
            <div className="section-heading">
              <h2 style={{ margin: 0 }}>Price market: this exact package</h2>
              <span style={{ fontSize: 11.5, color: "var(--muted-gray)" }}>
                {market.offers.length} offer{market.offers.length === 1 ? "" : "s"}
                {location.postalCode ? ` within ${location.radiusKm} km of ${location.postalCode}` : ""}
              </span>
            </div>
            <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, color: "var(--dark-gray)", fontWeight: 600 }}>LOW</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: "var(--teal-700)" }}>${Number(market.low).toFixed(2)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: "var(--dark-gray)", fontWeight: 600 }}>MEDIAN</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>${Number(market.median).toFixed(2)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: "var(--dark-gray)", fontWeight: 600 }}>HIGH</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>${Number(market.high).toFixed(2)}</div>
              </div>
            </div>

            <Tabs value={marketView} onValueChange={setMarketView} style={{ marginBottom: 12 }}>
              <TabsList>
                <TabsTrigger value="table">Table</TabsTrigger>
                <TabsTrigger value="map">Map</TabsTrigger>
              </TabsList>
              <TabsContent value="table">
                <div className="table-wrap table-wrap-scroll">
                  <table className="mk-table">
                    <thead>
                      <tr>
                        <th>Store</th>
                        <th>City</th>
                        {location.postalCode && <th>Distance</th>}
                        <th>Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {market.offers.slice(0, 8).map((offer, i) => (
                        <tr key={i}>
                          <td>{offer.store.name}</td>
                          <td>{offer.store.city || "—"}</td>
                          {location.postalCode && <td>{offer.distance_km != null ? `${offer.distance_km} km` : "—"}</td>}
                          <td style={{ fontWeight: 700 }}>${Number(offer.price).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
              <TabsContent value="map">
                <CompetitorMap mkStores={STORES} competitorStores={market.offers.map((o) => o.store)} height={320} selectedKey={selectedStoreKey} />
                <div style={{ marginTop: 12 }}>
                  <CompetitorStoreTable
                    mkStores={STORES}
                    competitorStores={market.offers.map((o) => o.store)}
                    selectedKey={selectedStoreKey}
                    onSelectStore={setSelectedStoreKey}
                  />
                </div>
              </TabsContent>
            </Tabs>

            <p style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 10, marginBottom: 0 }}>
              Scraped from public store listings and matched by product name/brand. Matches aren&apos;t guaranteed to be the identical package size.
            </p>
          </div>
        )}

        {similarProducts.length > 0 && (
          <div style={{ marginBottom: 36 }}>
            <div className="section-heading">
              <h2>Similar products</h2>
            </div>
            <div style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 6 }}>
              {similarProducts.map((p) => (
                <div key={p.id} style={{ flex: "0 0 210px" }}>
                  <ProductCard product={p} onQuickAdd={(prod) => addItem(prod.id).catch(() => {})} />
                </div>
              ))}
            </div>
          </div>
        )}

        {accessoryProducts.length > 0 && (
          <div>
            <div className="section-heading">
              <h2>Compatible accessories</h2>
            </div>
            <div style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 6 }}>
              {accessoryProducts.map((p) => (
                <div key={p.id} style={{ flex: "0 0 210px" }}>
                  <ProductCard product={p} onQuickAdd={(prod) => addItem(prod.id).catch(() => {})} />
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

// Ranks a pool of same-category/sub-category candidates into the "Similar
// products" rail: same plant_type as the current product first (when set),
// then closest retail_price_cad, excluding the product itself. Pool is
// already fetched hideOutOfStock/hideUnpriced (see getServerSideProps
// below), so this never has to filter dead-end items itself.
function rankSimilar(pool, product, limit) {
  const price = product.retail_price_cad != null ? Number(product.retail_price_cad) : null;
  return [...pool]
    .filter((p) => p.id !== product.id)
    .sort((a, b) => {
      const aSameType = product.plant_type && a.plant_type === product.plant_type ? 0 : 1;
      const bSameType = product.plant_type && b.plant_type === product.plant_type ? 0 : 1;
      if (aSameType !== bSameType) return aSameType - bSameType;
      if (price == null) return 0;
      const aDist = a.retail_price_cad != null ? Math.abs(Number(a.retail_price_cad) - price) : Infinity;
      const bDist = b.retail_price_cad != null ? Math.abs(Number(b.retail_price_cad) - price) : Infinity;
      return aDist - bDist;
    })
    .slice(0, limit);
}

export async function getServerSideProps({ params, req }) {
  const store = getStoreFromRequestCookies(req.headers.cookie);
  const location = getLocationFromRequestCookies(req.headers.cookie);
  try {
    const product = await getProduct(params.id, { store: store.id });

    const SIMILAR_LIMIT = 6;
    const similarPoolOpts = { hideOutOfStock: true, hideUnpriced: true, limit: 20 };
    const [subCategoryPool, categoryPool, accessoryData, market, watches, reviews] = await Promise.all([
      product.sub_category
        ? listProducts({ subCategory: product.sub_category, ...similarPoolOpts })
        : Promise.resolve({ items: [] }),
      product.category ? listProducts({ category: product.category, ...similarPoolOpts }) : Promise.resolve({ items: [] }),
      listProducts({ category: "Accessories", limit: 6 }),
      getProductMarket(product.id, { lat: location.lat, lng: location.lng, radiusKm: location.radiusKm }).catch(() => null),
      // null for guests (getWatches resolves that server-side) - the small
      // per-customer watch list, checked below for this product, is
      // cheaper than adding a dedicated per-product lookup endpoint.
      getWatches(req),
      getProductReviews(req, product.id),
    ]);
    const initialWatched = !!watches?.items?.some((w) => w.product?.id === product.id);

    // Prefer the tighter sub_category pool; top up from the broader
    // category pool (deduped by id) if it doesn't have enough on its own -
    // a category with very few sub_category siblings shouldn't return a
    // visibly short rail.
    let similarProducts = rankSimilar(subCategoryPool.items, product, SIMILAR_LIMIT);
    if (similarProducts.length < SIMILAR_LIMIT) {
      const haveIds = new Set([product.id, ...similarProducts.map((p) => p.id)]);
      const topUp = rankSimilar(
        categoryPool.items.filter((p) => !haveIds.has(p.id)),
        product,
        SIMILAR_LIMIT - similarProducts.length
      );
      similarProducts = [...similarProducts, ...topUp];
    }

    return {
      props: {
        product,
        similarProducts,
        accessoryProducts: accessoryData.items,
        market,
        reviews: reviews || { average_rating: null, review_count: 0, can_review: false, reviews: [] },
        storeShort: store.short,
        location,
        initialWatched,
      },
    };
  } catch {
    return {
      props: {
        product: null,
        similarProducts: [],
        accessoryProducts: [],
        market: null,
        reviews: { average_rating: null, review_count: 0, can_review: false, reviews: [] },
        storeShort: "",
        location: { postalCode: null, lat: null, lng: null, radiusKm: 30 },
        initialWatched: false,
        error: true,
      },
    };
  }
}
