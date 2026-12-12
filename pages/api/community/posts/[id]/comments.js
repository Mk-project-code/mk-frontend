import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { id } = req.query;
  return proxyToBackend(req, res, `/community/posts/${id}/comments`);
}
