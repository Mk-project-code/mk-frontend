import { proxyToBackend } from "@/lib/serverApiProxy";

// Read-only passthrough for address-autofill suggestions (GET /geocode/
// search) - same pattern as the sibling pages/api/geocode.js (postal code
// -> coordinates), just the free-text variant.
export default function handler(req, res) {
  const qs = new URLSearchParams(req.query).toString();
  return proxyToBackend(req, res, `/geocode/search${qs ? `?${qs}` : ""}`);
}
