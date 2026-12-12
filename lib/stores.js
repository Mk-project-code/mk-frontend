// TODO: once mk-backend has a /stores endpoint (see conversion plan —
// "stores + store_inventory"), fetch this list from the API instead of
// hardcoding it here. Kept as a shared constant for now, mirroring the
// prototype's own STORES const in MontKailash.dc.html, so every component
// that needs the store list (AgeGate, Navbar, store picker) uses the same
// data and the same selected-store persistence.

// latitude/longitude match mk-backend's app/migrations.py STORE_COORDINATES
// / app/seed_defaults.py DEFAULT_STORES - used by components/CompetitorMap.js
// on the product page's price-market map.
//
// Oakville isn't a real operating location - not a real business, never
// was. Deliberately not listed here so it can't be picked anywhere
// (customer store switcher, admin filters/dropdowns) - but its Store row
// stays in mk-backend's DB untouched, since it has 4 real historical
// orders and a real staff account (Devon Marsh) attached; deleting it
// would cascade-delete that order history. This file is the sole source
// of the *selectable* store list (see the TODO above), so removing it
// here is enough - nothing downstream needs a matching backend change.
// Real hours vary by day (Burlington isn't open the same window every day),
// so a single flat "hours" string was never accurate - it just said
// "9 a.m.-9 p.m. daily" regardless of what day it actually was. Keyed by
// Date.getDay() (0 = Sunday ... 6 = Saturday) so todaysHours() below can
// show the one line that's actually true today instead of a full weekly
// table nobody asked to fit into a footer/card.
const BURLINGTON_HOURS_BY_DAY = {
  0: "9 a.m.–10 p.m.", // Sunday
  1: "8 a.m.–11 p.m.", // Monday
  2: "8 a.m.–11 p.m.", // Tuesday
  3: "8 a.m.–11 p.m.", // Wednesday
  4: "8 a.m.–11 p.m.", // Thursday
  5: "8 a.m.–11 p.m.", // Friday
  6: "9 a.m.–11 p.m.", // Saturday
};

export const STORES = [
  {
    id: "burlington",
    name: "MontKailash Burlington",
    short: "Burlington",
    address: "1220 Brant St UNIT 3B, Burlington, ON L7P 1X8",
    hoursByDay: BURLINGTON_HOURS_BY_DAY,
    latitude: 43.3577,
    longitude: -79.7996,
  },
];

// Today's real hours for a store, e.g. "8 a.m.–11 p.m." - callers that want
// this to read naturally next to an address (see Footer.js/AgeGate.js)
// should append " today" themselves, since "today" isn't part of the value.
export function todaysHours(store, date = new Date()) {
  return store.hoursByDay[date.getDay()];
}

// A plain (non-HttpOnly) cookie, not localStorage: the selected store has
// to be readable both client-side (Navbar) and server-side, since pages
// fetch product/stock data in getServerSideProps (see mk-frontend/lib/api.js
// and host-app-ngrok.sh's note on why the SSR-first fetch pattern exists).
export const STORE_COOKIE = "mk_selected_store";

export function getStoredStore() {
  if (typeof document === "undefined") return STORES[0];
  const match = document.cookie.match(new RegExp(`(?:^|; )${STORE_COOKIE}=([^;]*)`));
  const id = match ? decodeURIComponent(match[1]) : null;
  return STORES.find((s) => s.id === id) || STORES[0];
}

// Fired right after the cookie is written, so anything holding
// store-scoped client state (CartContext's cart, primarily) can react
// without needing to import/know about this module. Previously nothing
// listened for a store switch at all: CartContext only ever fetched once,
// on mount, so switching stores via the Navbar dropdown (or AgeGate's
// first-visit picker) left the cart badge/`/cart` showing the *previous*
// store's cart until some unrelated mutation forced a refetch - including,
// worst case, into checkout's review step showing a stale subtotal for a
// different store than the one the order actually gets placed against.
export const STORE_CHANGED_EVENT = "mk:store-changed";

export function setStoredStore(id) {
  if (typeof document === "undefined") return;
  // 1 year, available site-wide.
  document.cookie = `${STORE_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent(STORE_CHANGED_EVENT, { detail: { id } }));
}

// Server-side helper for getServerSideProps({ req }) — reads the same
// cookie so SSR-fetched data (product lists, stock) can be store-scoped.
export function getStoreFromRequestCookies(cookieHeader) {
  if (!cookieHeader) return STORES[0];
  const match = cookieHeader.match(new RegExp(`(?:^|; )${STORE_COOKIE}=([^;]*)`));
  const id = match ? decodeURIComponent(match[1]) : null;
  return STORES.find((s) => s.id === id) || STORES[0];
}
