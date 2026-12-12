// Shared chip-class lookups for admin tables/badges - status concepts
// that appear in more than one place (stock status: inventory.js +
// product360/[id].js; order status: users/[id].js, matching the
// customer-facing statusChipClass already used on account/orders.js)
// previously had their own independently-hand-copied maps, one drifting
// from another only ever meant one more place to remember to update.

export const STOCK_STATUS_CHIP = { in: "chip-instock", low: "chip-low", out: "chip-out", unknown: "chip-unknown" };

// Market & Pricing Desk's pricing-queue rows (mk-backend's
// admin_market.py _classify_row) - "suggest" is a safe available
// decrease, "blocked" means the margin floor (not the competitor) is
// driving the number, "hold" needs no action, "stale" has no fresh
// evidence to recommend from at all.
export const PRICING_STATUS_CHIP = { suggest: "chip-instock", blocked: "chip-out", hold: "chip-unknown", stale: "chip-low" };

// Matches the source-of-truth status set in mk-backend's STATUS_LABELS
// (app/routers/orders.py) and the grouping account/orders.js's
// statusChipClass() already uses: "preparing" reads as in-progress/amber,
// "cancelled" reads as a stop/red, everything else (placed, delivered,
// picked_up, out_for_delivery, ready_for_pickup) reads as a normal
// on-track green.
export function orderStatusChip(status) {
  if (status === "preparing") return "chip-low";
  if (status === "cancelled") return "chip-out";
  return "chip-instock";
}
