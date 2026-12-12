import { proxyToBackend } from "@/lib/serverApiProxy";

// POST to like, DELETE to unlike - both forwarded as-is, mirroring
// pages/api/wishlist/[productId].js's method split.
export default function handler(req, res) {
  const { id } = req.query;
  return proxyToBackend(req, res, `/community/posts/${id}/like`);
}
