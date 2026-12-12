import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  const { entryId } = req.query;
  return proxyToBackend(req, res, `/journal/${entryId}`);
}
