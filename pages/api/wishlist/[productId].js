import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { productId } = req.query;
  return proxyToBackend(req, res, `/wishlist/${productId}`);
}
