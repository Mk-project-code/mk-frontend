import { proxyToBackend } from "@/lib/serverApiProxy";

// Mints the customer's short-lived in-store QR token (see
// mk-backend/app/routers/auth.py's create_instore_token) - proxied like
// every other mutation, so the browser never talks to mk-backend directly.
// Called client-side and re-called on an interval by pages/account/qr.js
// to keep the on-screen code from going stale.
export default function handler(req, res) {
  return proxyToBackend(req, res, "/auth/instore-token");
}
