import { getOrders, getRewards, getWishlist, getWatches } from "@/lib/accountData";
import { getProduct, listProducts, getMarketSavingsSummary } from "@/lib/api";

// A watch is "close to triggering" once the product's current price is
// within this fraction above the customer's own threshold - e.g. 1.15
// means "within 15% of their target," not just already-met (which would
// already have fired a real price_alert notification - see
// mk-backend/app/routers/admin_items.py's update_product, the only place
// that notification type is sent). Watches with no threshold (restock-
// only alerts) can't be "close" to a price target at all, so they're
// excluded here rather than treated as always/never close.
const WATCH_CLOSE_MULTIPLIER = 1.15;

// Aggregates everything the signed-in dashboard needs (shared by pages/account/index.js
// and pages/index.js's signed-in view). Caller must already know the request is signed in.
export async function getDashboardData({ req, store }) {
  const [rewards, ordersData, wishlistData, watchesData] = await Promise.all([
    getRewards(req),
    getOrders(req),
    getWishlist(req),
    getWatches(req),
  ]);

  const orders = ordersData?.items ?? [];
  const wishlist = wishlistData?.items ?? [];
  const watches = watchesData?.items ?? [];

  // "Buy again" pulls from the customer's recent orders (not just the single
  // most recent one, which left the rail with only that order's handful of
  // items), deduplicated by product and capped, most-recently-ordered first.
  const BUY_AGAIN_ORDERS = 4;
  const BUY_AGAIN_LIMIT = 12;
  const seen = new Set();
  const buyAgainIds = [];
  for (const order of orders.slice(0, BUY_AGAIN_ORDERS)) {
    for (const item of order.items) {
      if (!seen.has(item.product_id)) {
        seen.add(item.product_id);
        buyAgainIds.push(item.product_id);
      }
    }
  }
  const fetched = await Promise.all(
    buyAgainIds.slice(0, BUY_AGAIN_LIMIT).map((id) => getProduct(id, { store: store.id }).catch(() => null))
  );
  const buyAgainProducts = fetched.filter(Boolean);

  const avgOrderValue = orders.length > 0 ? orders.reduce((sum, o) => sum + Number(o.total), 0) / orders.length : 0;

  // Only actually rendered for a brand-new account with no order history -
  // DashboardContent.js's "Buy again"/Purchase Insights/Recent order
  // sections all correctly no-op on zero orders rather than faking
  // history, which previously left the whole dashboard body empty below
  // the stat tiles. Fetched unconditionally (cheap, one extra call) so the
  // common signed-in-with-history path doesn't pay for a branch to check
  // first.
  let newProducts = [];
  try {
    newProducts = (await listProducts({ limit: 12 })).items;
  } catch {
    // Empty state still renders fine without it - ProductRail itself
    // already no-ops on an empty/missing products array.
  }

  // Price drops / trending both reuse GET /products' existing sort
  // options (see routers/products.py) - real recent price-change/
  // sales-volume data, never a fabricated "trending score". Each is
  // independently allowed to fail without breaking the rest of the
  // dashboard, same reasoning as newProducts above.
  let priceDropProducts = [];
  try {
    priceDropProducts = (await listProducts({ sort: "price_drop", limit: 12 })).items;
  } catch {
    // ProductRail no-ops on empty/missing products.
  }

  let trendingProducts = [];
  try {
    trendingProducts = (await listProducts({ sort: "trending", limit: 12 })).items;
  } catch {
    // ProductRail no-ops on empty/missing products.
  }

  // Real, sitewide - never estimated. Null avg_savings_pct (nothing
  // compared yet) is treated the same as a fetch failure: the teaser
  // just doesn't render rather than showing a fake/zero figure.
  let marketSavings = null;
  try {
    marketSavings = await getMarketSavingsSummary();
  } catch {
    // Teaser banner no-ops on a null summary.
  }

  const closeWatchProducts = watches
    .filter((w) => w.threshold != null && w.product?.retail_price_cad != null && Number(w.product.retail_price_cad) <= Number(w.threshold) * WATCH_CLOSE_MULTIPLIER)
    .sort((a, b) => Number(a.product.retail_price_cad) / Number(a.threshold) - Number(b.product.retail_price_cad) / Number(b.threshold))
    .map((w) => w.product);

  return {
    rewards,
    orders,
    wishlist,
    watches,
    buyAgainProducts,
    avgOrderValue,
    newProducts,
    priceDropProducts,
    trendingProducts,
    marketSavings,
    closeWatchProducts,
  };
}
