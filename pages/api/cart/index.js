import { proxyToBackend } from "@/lib/serverApiProxy";

// GET /api/cart?store=<slug> and POST /api/cart/items go through separate
// files (Next.js pages/api routes are one file per path); this file only
// needs to exist for GET since add/update/remove live under items.js /
// items/[productId].js.
export default function handler(req, res) {
  const qs = new URLSearchParams(req.query).toString();
  return proxyToBackend(req, res, `/cart${qs ? `?${qs}` : ""}`);
}
