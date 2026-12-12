// Shared display helpers ported from MontKailash.dc.html's script block
// (colorFor/stockMeta/badge logic) — used anywhere a product renders as a
// colored initial-letter tile with a stock dot (ProductCard, cart lines,
// the PDP). Centralized here instead of copy-pasted per component.

import sanitizeHtml from "sanitize-html";

const PALETTE = ["#0F9B8E", "#2C6596", "#6A4B8A", "#C88718", "#536057", "#0B3D4A"];

// product.long_description/short_description come straight from the OCS
// catalogue import (mk-scraper/sources/ocs_catalogue.py) - a supplier
// spreadsheet, not content this app authored - and a real chunk of rows
// contain actual (sometimes malformed, e.g. "</br>" closing a void tag)
// HTML markup: <p>, <br>, <strong>/<b>, <ul>/<li>. Rendered as plain text
// (the PDP used to just drop {description} in a <p>), that markup shows up
// literally as "<br>" on the page instead of a line break. sanitize-html
// parses it as real HTML (tolerating the malformed bits the way a browser
// would) and strips everything outside this small allowlist - no
// attributes allowed at all, so there's no <a href="javascript:...">/
// onerror=.../style= vector hiding in supplier data we don't control.
// Deliberately not isomorphic-dompurify: it pulls in jsdom purely to run
// server-side, and jsdom's own transitive deps (html-encoding-sniffer's
// ESM/CJS interop with @exodus/bytes) crashed SSR outright in practice.
// sanitize-html is a pure JS/htmlparser2-based sanitizer with no DOM
// dependency at all, so it has nothing like that to break.
const DESCRIPTION_ALLOWED_TAGS = ["p", "br", "strong", "b", "em", "i", "ul", "ol", "li"];

export function sanitizeDescriptionHtml(html) {
  if (!html) return "";
  return sanitizeHtml(html, { allowedTags: DESCRIPTION_ALLOWED_TAGS, allowedAttributes: {} });
}

export function colorFor(id) {
  let h = 0;
  for (const c of String(id)) h += c.charCodeAt(0);
  return PALETTE[h % PALETTE.length];
}

// The letter shown on a product's colored tile. Brand names are always
// words ("Emprise Canada", "Spinach"), but plenty of product names start
// with a number ("1000mg THC Indica Oil Drops", "510 Thread Battery") —
// falling back to product_name[0] for those put a bare digit in the tile
// instead of a letter, which reads as a broken placeholder rather than a
// brand mark. Prefer the first letter (A-Z) found in brand, then in
// product_name, before giving up.
function firstLetter(str) {
  const match = String(str || "").match(/[a-z]/i);
  return match ? match[0].toUpperCase() : null;
}

export function tileLetter(product) {
  return firstLetter(product?.brand) || firstLetter(product?.product_name) || "?";
}

// TODO: real per-store stock (in/low/out) comes from the store_inventory
// table once that's populated by a stock-taking flow — until then, fall
// back to the catalogue-level flag so the dot/label at least render
// something honest.
export function stockMeta(product) {
  if (product.store_stock_status === "in") return { label: "In stock", color: "#0F9B8E" };
  if (product.store_stock_status === "low") return { label: "Limited stock", color: "#C88718" };
  if (product.store_stock_status === "out") return { label: "Out of stock", color: "#B23A3A" };
  if (product.catalogue_stock_status === "YES") return { label: "In stock", color: "#0F9B8E" };
  if (product.catalogue_stock_status === "NO") return { label: "Out of stock", color: "#B23A3A" };
  return { label: "Availability not confirmed", color: "#8a938c" };
}

// "new" / "price drop" callers can still pass badge="new" | "price"
// explicitly for the one-off cases that aren't backed by real product data
// (see productBadges below for the real, server-driven merchandising
// badges - "New"/"Featured"/"Staff Pick"/"Clearance"/... - assigned per
// product from the admin "Product badges" tab).
export function badgeFor(badge) {
  if (badge === "new") return { text: "New", bg: "#E3F6F4", color: "#0F9B8E" };
  if (badge === "price") return { text: "Price drop", bg: "#FFF4D9", color: "#8a6110" };
  return null;
}

// Real, staff-assigned merchandising badges from ProductPublic.badges /
// ItemAdminPublic.badges (see mk-backend's admin_badges.py +
// products.py's _attach_badges) - a product can carry more than one, unlike
// badgeFor's single caller-supplied badge above.
export function productBadges(product) {
  return (product?.badges || []).map((b) => ({ text: b.label, bg: b.bg_color, color: b.text_color }));
}

// Cannabis potency (THC/CBD %) must never display rounded up - a batch that
// tested at 31.849% is legally a 31.84% product, and rounding the displayed
// figure to 31.85% overstates it. Math.floor(x*100)/100 can't be trusted
// here (floating-point multiplication can already have lost precision
// before the floor runs), so this truncates the decimal string itself
// instead of doing math on the number.
export function truncatePotency(value) {
  if (value == null) return null;
  const str = String(value);
  const dot = str.indexOf(".");
  if (dot === -1) return `${str}.00`;
  return str.slice(0, dot + 3).padEnd(dot + 3, "0");
}

// Only meaningful when the size string's own unit is actually grams - not
// mg, capsule/pack counts, or mL, where "$/g" doesn't mean anything
// comparable (an edible's "$/g" would be dominated by inert filler weight,
// not the active ingredient). net_weight itself is unreliable (null for
// almost every product - see sizeSortValue below), so this parses the
// gram quantity straight out of the size string, same approach as
// sizeSortValue, but only when that string's unit is grams.
export function pricePerGram(product) {
  if (product.retail_price_cad == null || !product.size) return null;
  const s = String(product.size).trim().toLowerCase();
  const compound = s.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*g\b/);
  const grams = compound ? parseFloat(compound[1]) * parseFloat(compound[2]) : parseFloat(s.match(/^(\d+(?:\.\d+)?)\s*g\b/)?.[1]);
  return grams > 0 ? product.retail_price_cad / grams : null;
}

// net_weight is null for essentially every product in the OCS import (not
// just Pink Kush - checked across categories), so sorting size-variant chips
// by it is a silent no-op that leaves them in whatever order the DB query
// returned (e.g. Pink Kush rendered 14g/28g/3.5g/7g, its id order, instead of
// small-to-large). Parses the `size` string instead - "3.5g" -> 3.5,
// "20x0.5g" -> 10 (count x per-unit, so pre-roll/capsule packs still rank by
// total quantity), "100 caps"/"4 Pack" -> the leading count.
export function sizeSortValue(sizeStr) {
  if (!sizeStr) return Infinity;
  const s = String(sizeStr).trim().toLowerCase();
  const compound = s.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/);
  if (compound) return parseFloat(compound[1]) * parseFloat(compound[2]);
  const single = s.match(/(\d+(?:\.\d+)?)/);
  return single ? parseFloat(single[1]) : Infinity;
}

// Prefers a real net_weight when a product actually has one, falling back to
// the parsed size string - see sizeSortValue above for why the fallback is
// needed in practice.
export function variantSortValue(item) {
  const weight = item?.net_weight != null ? Number(item.net_weight) : null;
  return weight != null && !Number.isNaN(weight) ? weight : sizeSortValue(item?.size);
}
