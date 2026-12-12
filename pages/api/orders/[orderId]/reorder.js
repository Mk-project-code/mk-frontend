import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { orderId } = req.query;
  return proxyToBackend(req, res, `/orders/${orderId}/reorder`);
}
