import { proxyToBackend } from "@/lib/serverApiProxy";

// Client-side passthrough for /compare (see pages/api/products/[id].js's
// identical rationale - compare.js only knows product ids from
// localStorage in the browser, so it can't use lib/api.js's
// getProductMarket, which is server-side-only). Forwards lat/lng/radius_km
// (see lib/location.js) so compare.js's radius-limited market fetch works
// the same way the PDP's server-side one does.
export default function handler(req, res) {
  const { id, ...rest } = req.query;
  const qs = new URLSearchParams(rest).toString();
  return proxyToBackend(req, res, `/products/${id}/market${qs ? `?${qs}` : ""}`);
}
