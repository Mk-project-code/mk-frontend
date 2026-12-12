import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const qs = new URLSearchParams(req.query).toString();
  return proxyToBackend(req, res, `/community/posts${qs ? `?${qs}` : ""}`);
}
