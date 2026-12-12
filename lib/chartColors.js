// Shared categorical palette for charts that break spend/revenue down by
// product category (components/account/PurchaseInsights.js,
// pages/admin/analytics.js) - was defined identically (byte-for-byte) in
// both files with no shared module, so a future edit to one and not the
// other would silently produce two different "Flower" colors on two
// different pages. Same reasoning as lib/statusChips.js's own extraction.
//
// Drawn from the dataviz skill's validated default categorical order (6 of
// its 8 slots - the app has exactly 6 real product categories) rather than
// the app's own per-category accent colors (pages/index.js's CATEGORIES),
// because those weren't validated for CVD-safety as a categorical set -
// this palette was (`node scripts/validate_palette.js` - all hard gates
// pass; 3 of 6 slots sit under 3:1 contrast on a white card, hence the
// always-visible text labels in both charts instead of a color-only swatch
// legend).
export const CATEGORY_COLORS = {
  Flower: "#2a78d6",
  Vapes: "#eb6834",
  Edibles: "#1baf7a",
  Extracts: "#eda100",
  Topicals: "#e87ba4",
  Accessories: "#008300",
};

export const OTHER_COLOR = "var(--muted-gray)";
