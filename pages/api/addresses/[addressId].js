import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { addressId } = req.query;
  return proxyToBackend(req, res, `/addresses/${addressId}`);
}
