// Tokens are stateless now (see mk-backend/app/security.py) - there's
// nothing server-side to revoke before expiry, so signing out is just
// clearing the httponly cookie. No backend round trip needed.

import { CUSTOMER_TOKEN_COOKIE, clearTokenCookie } from "@/lib/tokenCookie";

export default function handler(req, res) {
  clearTokenCookie(res, CUSTOMER_TOKEN_COOKIE);
  return res.status(200).json({ status: "ok" });
}
