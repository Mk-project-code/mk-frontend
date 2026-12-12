import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { productId, ...rest } = req.query;
  const qs = new URLSearchParams(rest).toString();
  return proxyToBackend(req, res, `/cart/items/${productId}${qs ? `?${qs}` : ""}`);
}
