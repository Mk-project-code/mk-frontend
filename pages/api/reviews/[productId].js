import { proxyToBackend } from "@/lib/serverApiProxy";

// GET (list + can_review) and POST (submit) both proxy here - mk-backend's
// app/routers/products.py handles the method split.
export default function handler(req, res) {
  const { productId } = req.query;
  return proxyToBackend(req, res, `/products/${productId}/reviews`);
}
