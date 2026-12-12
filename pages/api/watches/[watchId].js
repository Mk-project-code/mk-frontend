import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { watchId } = req.query;
  return proxyToBackend(req, res, `/watches/${watchId}`);
}
