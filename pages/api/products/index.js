import { proxyToBackend } from "@/lib/serverApiProxy";

// Read-only passthrough for client components that need to search
// products without knowing anything server-side first (e.g. admin
// product360's search box) - see pages/api/products/[id].js for the
// single-product version and why this pattern exists at all.
export default function handler(req, res) {
  const qs = new URLSearchParams(req.query).toString();
  return proxyToBackend(req, res, `/products${qs ? `?${qs}` : ""}`);
}
