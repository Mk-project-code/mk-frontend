import { proxyToBackend } from "@/lib/serverApiProxy";

// Read-only passthrough so the browser can geocode a postal code without
// calling mk-backend (or Nominatim) directly - same pattern as
// pages/api/products/index.js.
export default function handler(req, res) {
  const qs = new URLSearchParams(req.query).toString();
  return proxyToBackend(req, res, `/geocode${qs ? `?${qs}` : ""}`);
}
