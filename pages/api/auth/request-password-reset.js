import { proxyToBackend } from "@/lib/serverApiProxy";

export default function handler(req, res) {
  return proxyToBackend(req, res, "/auth/request-password-reset");
}
