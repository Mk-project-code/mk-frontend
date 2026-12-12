// Customer-entered postal code + search radius, used to show real
// distance-limited competitor pricing (see lib/api.js's getProductMarket
// and mk-backend's GET /geocode + GET /products/{id}/market). Plain
// (non-HttpOnly) cookies, same reasoning as lib/stores.js's STORE_COOKIE:
// needed both client-side (landing page, age gate) and server-side (PDP/
// compare's getServerSideProps), and there's no user account requirement
// for browsing as a guest.

export const POSTAL_COOKIE = "mk_postal_code";
export const RADIUS_COOKIE = "mk_radius_km";
export const DEFAULT_RADIUS_KM = 30;
export const RADIUS_OPTIONS_KM = [5, 10, 20, 30, 50, 100];

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name, value) {
  if (typeof document === "undefined") return;
  // 1 year, available site-wide - matches setStoredStore's lifetime.
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

// { postalCode, lat, lng, city, province, radiusKm } - postalCode/lat/lng/
// city/province are all null until a real /geocode lookup succeeds;
// radiusKm always has a value (defaults to DEFAULT_RADIUS_KM) so the
// radius control always has something to show even before a postal code
// is set. city/province come straight from GET /geocode's response (see
// mk-backend's CanadaPostalCode-backed lookup) - null for the rare postal
// code that table doesn't have.
export function getStoredLocation() {
  if (typeof document === "undefined") return emptyLocation();
  return locationFromCookieHeader(document.cookie);
}

export function getLocationFromRequestCookies(cookieHeader) {
  return locationFromCookieHeader(cookieHeader);
}

function locationFromCookieHeader(cookieHeader) {
  const raw = readCookie(cookieHeader, POSTAL_COOKIE);
  const radiusRaw = readCookie(cookieHeader, RADIUS_COOKIE);
  const radiusKm = radiusRaw ? Number(radiusRaw) : DEFAULT_RADIUS_KM;
  if (!raw) return emptyLocation(radiusKm);

  // Cookie value is "POSTAL@lat,lng@city|province" so a postal code, its
  // coordinates, and its city/province all travel together in one cookie -
  // see setStoredLocation. The trailing "@city|province" segment is
  // optional (absent from a cookie set before city/province existed, or
  // when /geocode couldn't supply them), so this still parses cleanly
  // without it.
  const [postalCode, coords, cityProvince] = raw.split("@");
  const [lat, lng] = (coords || "").split(",").map(Number);
  const [city, province] = cityProvince ? cityProvince.split("|") : [null, null];

  return {
    postalCode: postalCode || null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    city: city || null,
    province: province || null,
    radiusKm,
  };
}

function emptyLocation(radiusKm = DEFAULT_RADIUS_KM) {
  return { postalCode: null, lat: null, lng: null, city: null, province: null, radiusKm };
}

export function setStoredLocation({ postalCode, lat, lng, city, province, radiusKm }) {
  if (postalCode != null && lat != null && lng != null) {
    const cityProvincePart = city && province ? `@${city}|${province}` : "";
    writeCookie(POSTAL_COOKIE, `${postalCode}@${lat},${lng}${cityProvincePart}`);
  }
  if (radiusKm != null) writeCookie(RADIUS_COOKIE, String(radiusKm));
}

// Great-circle distance in km - client-side mirror of mk-backend's
// app/geocoding.py::haversine_km, used by AgeGate's "Use my location" to
// pick the nearer of the two real stores from a browser geolocation fix,
// without needing a round trip to the server for two known points.
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Nearest of a list of {latitude, longitude} stores to a given point -
// used by AgeGate's "Use my location" (see lib/stores.js's STORES, which
// carries real lat/lng for both MK locations).
export function nearestStore(lat, lng, stores) {
  return stores.reduce((closest, store) => {
    const dist = haversineKm(lat, lng, store.latitude, store.longitude);
    return !closest || dist < closest.dist ? { store, dist } : closest;
  }, null)?.store;
}
