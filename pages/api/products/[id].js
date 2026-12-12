import { proxyToBackend } from "@/lib/serverApiProxy";

// Read-only passthrough so client components (e.g. /compare, which only
// knows which product ids to show from localStorage in the browser) can
// fetch product data without calling mk-backend directly - matching the
// same-origin-proxy rule every other backend call in this app follows
// (see lib/serverApiProxy.js).
export default function handler(req, res) {
  const { id, ...rest } = req.query;
  const qs = new URLSearchParams(rest).toString();
  return proxyToBackend(req, res, `/products/${id}${qs ? `?${qs}` : ""}`);
}
